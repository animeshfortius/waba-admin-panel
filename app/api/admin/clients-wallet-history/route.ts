import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

const ELEVATED_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "WHITE_LABEL_RESELLER",
  "RESELLER",
  "SUB_RESELLER",
];

const PARENT_FIELDS = [
  "parentId",
  "parentUserId",
  "resellerId",
  "createdById",
  "ownerId",
];

function decodeSessionCookie(raw?: string) {
  if (!raw) return null;
  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    return JSON.parse(decoded);
  } catch {
    try {
      return JSON.parse(decodeURIComponent(raw));
    } catch {
      return null;
    }
  }
}

async function getSessionUser(req: NextRequest) {
  const cookieStore = await cookies();
  const token =
    cookieStore.get("session")?.value ||
    cookieStore.get("auth_token")?.value ||
    cookieStore.get("waba_session")?.value ||
    req.headers.get("x-user-id");

  if (!token) return null;

  const parsed = decodeSessionCookie(token);
  const userId = parsed?.id || parsed?.userId || token;

  const user = await prisma.user.findUnique({
    where: { id: String(userId) },
    select: {
      id: true,
      username: true,
      name: true,
      email: true,
      role: true,
    },
  });

  return user;
}

function extractParentId(record: Record<string, any>): string | null {
  for (const field of PARENT_FIELDS) {
    const val = record?.[field];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

async function getDescendantUserIds(rootId: string): Promise<string[]> {
  const allUsers = (await prisma.user.findMany({
    select: { id: true },
  })) as Array<Record<string, any>>;

  // Fetch full rows safely via raw/untyped fallback only if needed; here we map children from DB rows
  const userDb = prisma.user as any;
  const rows: Array<Record<string, any>> =
    (await userDb.findMany({})) || allUsers;

  const childrenMap = new Map<string, string[]>();
  for (const u of rows) {
    const id = String(u?.id || "");
    if (!id) continue;
    const parentId = extractParentId(u);
    if (parentId) {
      const list = childrenMap.get(parentId) || [];
      list.push(id);
      childrenMap.set(parentId, list);
    }
  }

  const visited = new Set<string>();
  const queue: string[] = [rootId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const kids = childrenMap.get(current) || [];
    for (const kid of kids) {
      if (kid !== rootId && !visited.has(kid)) {
        visited.add(kid);
        queue.push(kid);
      }
    }
  }

  return Array.from(visited);
}

export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getSessionUser(req);
    if (!sessionUser?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const role = String(sessionUser.role || "USER").trim().toUpperCase();
    if (!ELEVATED_ROLES.includes(role)) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const roleFilter = (searchParams.get("role") || "ALL").trim().toUpperCase();
    const bucketFilter = (searchParams.get("bucket") || "ALL")
      .trim()
      .toUpperCase();
    const typeFilter = (searchParams.get("type") || "ALL").trim().toUpperCase();

    const isGlobalAdmin = role === "SUPER_ADMIN" || role === "ADMIN";
    const allowedUserIds = isGlobalAdmin
      ? null
      : await getDescendantUserIds(sessionUser.id);

    if (!isGlobalAdmin && (!allowedUserIds || allowedUserIds.length === 0)) {
      return NextResponse.json({
        success: true,
        scope: "DOWNLINE",
        entries: [],
        summary: {
          totalCredit: 0,
          totalDebit: 0,
          actualCredit: 0,
          actualDebit: 0,
          virtualCredit: 0,
          virtualDebit: 0,
        },
      });
    }

    const db = prisma as any;
    const ledgerDelegate =
      db.creditHistory ||
      db.walletLedger ||
      db.walletTransaction ||
      db.creditLog ||
      null;

    if (!ledgerDelegate) {
      return NextResponse.json(
        {
          success: false,
          error: "Ledger model not found on Prisma client.",
        },
        { status: 500 }
      );
    }

    const rawRows = await ledgerDelegate.findMany({
      where: {
        ...(allowedUserIds ? { userId: { in: allowedUserIds } } : {}),
        ...(typeFilter !== "ALL" ? { type: typeFilter } : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    });

    const entries = rawRows
      .map((row: any) => {
        const rawBucket = String(
          row.walletType || row.bucket || row.balanceType || "VIRTUAL"
        )
          .trim()
          .toUpperCase();
        const bucket = rawBucket === "ACTUAL" ? "ACTUAL" : "VIRTUAL";
        const type =
          String(row.type || row.direction || "CREDIT")
            .trim()
            .toUpperCase() === "DEBIT"
            ? "DEBIT"
            : "CREDIT";

        return {
          id: String(row.id),
          userId: String(row.userId),
          amount: Number(row.amount || 0),
          type,
          bucket,
          source: row.source || row.channel || "PANEL",
          remarks: row.remarks || row.note || row.description || "",
          createdAt: row.createdAt,
          user: row.user || null,
        };
      })
      .filter((row: any) => {
        if (bucketFilter !== "ALL" && row.bucket !== bucketFilter) return false;
        const targetRole = String(row.user?.role || "USER").toUpperCase();
        if (roleFilter !== "ALL" && targetRole !== roleFilter) return false;
        if (!q) return true;
        const text = [
          row.user?.name,
          row.user?.username,
          row.user?.email,
          row.source,
          row.remarks,
          row.bucket,
          row.type,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return text.includes(q);
      });

    let totalCredit = 0;
    let totalDebit = 0;
    let actualCredit = 0;
    let actualDebit = 0;
    let virtualCredit = 0;
    let virtualDebit = 0;

    for (const e of entries) {
      const amt = Number(e.amount || 0);
      if (e.type === "DEBIT") {
        totalDebit += amt;
        if (e.bucket === "ACTUAL") actualDebit += amt;
        else virtualDebit += amt;
      } else {
        totalCredit += amt;
        if (e.bucket === "ACTUAL") actualCredit += amt;
        else virtualCredit += amt;
      }
    }

    return NextResponse.json({
      success: true,
      scope: isGlobalAdmin ? "ALL_ACCOUNTS" : "DOWNLINE",
      entries,
      summary: {
        totalCredit,
        totalDebit,
        actualCredit,
        actualDebit,
        virtualCredit,
        virtualDebit,
      },
    });
  } catch (err: any) {
    console.error("GET /api/admin/clients-wallet-history error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load ledger" },
      { status: 500 }
    );
  }
}