import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

const ELEVATED_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "RESELLER",
  "WHITE_LABEL_RESELLER",
];

const PARENT_FIELDS = [
  "parentId",
  "parentUserId",
  "resellerId",
  "createdById",
  "ownerId",
];

const CAMPAIGN_NOISE_PATTERNS = [
  "camp_",
  "campaign",
  "delivered(",
  "read(",
  "failed(",
  "undelivered",
  "message",
  "msg_",
  "webhook",
  "broadcast",
  "template",
  "quota",
];

function isCampaignOrDeliveryEntry(source: string, remarks: string): boolean {
  const combined = `${source} ${remarks}`.toLowerCase();
  return CAMPAIGN_NOISE_PATTERNS.some((pat) => combined.includes(pat));
}

function isWalletRechargeEntry(
  type: "CREDIT" | "DEBIT",
  source: string,
  remarks: string
): boolean {
  if (isCampaignOrDeliveryEntry(source, remarks)) return false;

  const combined = `${source} ${remarks}`.toLowerCase();
  const hasRechargeSignal =
    combined.includes("recharge") ||
    combined.includes("added by") ||
    combined.includes("balance added") ||
    combined.includes("topup") ||
    combined.includes("top-up") ||
    combined.includes("manual") ||
    combined.includes("wallet");

  if (type === "CREDIT") {
    return hasRechargeSignal || !combined.trim();
  }

  // For DEBIT, only keep explicit recharge reversal / clawback if present
  return (
    combined.includes("reversal") ||
    combined.includes("revoke") ||
    combined.includes("recharge")
  );
}

function decodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const json = Buffer.from(parts[1], "base64url").toString("utf8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function decodeCookieJson(raw?: string): Record<string, any> | null {
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    try {
      return JSON.parse(decodeURIComponent(raw));
    } catch {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
  }
}

async function resolveSessionUser(req: NextRequest) {
  const cookieStore = await cookies();
  const allCookies = cookieStore.getAll();

  let candidateId: string | null = null;
  let candidateEmail: string | null = null;

  const headerUserId = req.headers.get("x-user-id");
  if (headerUserId) candidateId = headerUserId.trim();

  for (const c of allCookies) {
    const val = c.value || "";
    const jwtPayload = decodeJwtPayload(val);
    if (jwtPayload?.id || jwtPayload?.userId || jwtPayload?.sub) {
      candidateId = String(jwtPayload.id || jwtPayload.userId || jwtPayload.sub);
      if (jwtPayload.email) candidateEmail = String(jwtPayload.email);
      break;
    }
    const obj = decodeCookieJson(val);
    if (obj?.id || obj?.userId || obj?.user?.id) {
      candidateId = String(obj.id || obj.userId || obj.user?.id);
      if (obj.email || obj.user?.email) {
        candidateEmail = String(obj.email || obj.user?.email);
      }
      break;
    }
  }

  if (!candidateId && !candidateEmail) {
    try {
      const origin = req.nextUrl.origin;
      const cookieHeader = req.headers.get("cookie") || "";
      const meRes = await fetch(`${origin}/api/auth/me`, {
        headers: { cookie: cookieHeader },
        cache: "no-store",
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData?.success && meData?.user?.id) {
          candidateId = String(meData.user.id);
        }
      }
    } catch {
      // ignore
    }
  }

  if (candidateId) {
    const byId = await prisma.user.findUnique({
      where: { id: candidateId },
      select: { id: true, username: true, name: true, email: true, role: true },
    });
    if (byId) return byId;
  }

  if (candidateEmail) {
    const byEmail = await prisma.user.findFirst({
      where: { email: candidateEmail },
      select: { id: true, username: true, name: true, email: true, role: true },
    });
    if (byEmail) return byEmail;
  }

  return null;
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

function normalizeRole(
  raw?: string | null
): "RESELLER" | "WHITE_LABEL_RESELLER" | "USER" | "SUPER_ADMIN" | "ADMIN" {
  const r = String(raw || "USER").trim().toUpperCase();
  if (r === "SUPER_ADMIN") return "SUPER_ADMIN";
  if (r === "ADMIN") return "ADMIN";
  if (r === "WHITE_LABEL_RESELLER" || r === "WL_RESELLER") {
    return "WHITE_LABEL_RESELLER";
  }
  if (r === "RESELLER" || r === "SUB_RESELLER") return "RESELLER";
  return "USER";
}

function collectDescendants(
  rootId: string,
  childrenMap: Map<string, string[]>
): Set<string> {
  const result = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const kids = childrenMap.get(curr) || [];
    for (const k of kids) {
      if (k !== rootId && !result.has(k)) {
        result.add(k);
        queue.push(k);
      }
    }
  }
  return result;
}

export async function GET(req: NextRequest) {
  try {
    const sessionUser = await resolveSessionUser(req);
    if (!sessionUser?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const sessionRole = normalizeRole(sessionUser.role);
    if (!ELEVATED_ROLES.includes(sessionRole)) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      );
    }

    const userDb = prisma.user as any;
    const allUsers: Array<Record<string, any>> = await userDb.findMany({});

    const usersById = new Map<string, Record<string, any>>();
    const childrenMap = new Map<string, string[]>();

    for (const u of allUsers) {
      const id = String(u?.id || "");
      if (!id) continue;
      usersById.set(id, u);
      const pId = extractParentId(u);
      if (pId) {
        const arr = childrenMap.get(pId) || [];
        arr.push(id);
        childrenMap.set(pId, arr);
      }
    }

    const isGlobalAdmin =
      sessionRole === "SUPER_ADMIN" || sessionRole === "ADMIN";
    const allowedScopeIds = isGlobalAdmin
      ? new Set<string>(Array.from(usersById.keys()))
      : collectDescendants(sessionUser.id, childrenMap);

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const roleFilter = (searchParams.get("role") || "ALL").trim().toUpperCase();
    const bucketFilter = (searchParams.get("bucket") || "ALL")
      .trim()
      .toUpperCase();
    const typeFilter = (searchParams.get("type") || "ALL").trim().toUpperCase();
    const parentIdFilter = (searchParams.get("parentId") || "").trim();
    const fromDate = (searchParams.get("from") || "").trim();
    const toDate = (searchParams.get("to") || "").trim();

    const selectableParents = Array.from(allowedScopeIds)
      .map((id) => usersById.get(id))
      .filter(Boolean)
      .map((u: any) => ({
        id: String(u.id),
        name: u.name || u.username || u.email || String(u.id),
        username: u.username || "",
        email: u.email || "",
        role: normalizeRole(u.role),
        parentId: extractParentId(u),
      }))
      .filter(
        (u) => u.role === "RESELLER" || u.role === "WHITE_LABEL_RESELLER"
      )
      .sort((a, b) => a.name.localeCompare(b.name));

    let targetUserIds = new Set<string>(allowedScopeIds);

    if (parentIdFilter) {
      if (!allowedScopeIds.has(parentIdFilter)) {
        return NextResponse.json(
          { success: false, error: "Selected account is outside your scope." },
          { status: 403 }
        );
      }
      const subtree = collectDescendants(parentIdFilter, childrenMap);
      subtree.add(parentIdFilter);
      targetUserIds = new Set<string>(
        Array.from(subtree).filter((id) => allowedScopeIds.has(id))
      );
    }

    if (targetUserIds.size === 0) {
      return NextResponse.json({
        success: true,
        scope: isGlobalAdmin ? "ALL_ACCOUNTS" : "DOWNLINE",
        selectableParents,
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
        { success: false, error: "Ledger model not found on Prisma client." },
        { status: 500 }
      );
    }

    const dateWhere: Record<string, Date> = {};
    if (fromDate) {
      const d = new Date(`${fromDate}T00:00:00.000Z`);
      if (!Number.isNaN(d.getTime())) dateWhere.gte = d;
    }
    if (toDate) {
      const d = new Date(`${toDate}T23:59:59.999Z`);
      if (!Number.isNaN(d.getTime())) dateWhere.lte = d;
    }

    const rawRows = await ledgerDelegate.findMany({
      where: {
        userId: { in: Array.from(targetUserIds) },
        ...(typeFilter !== "ALL" ? { type: typeFilter } : {}),
        ...(Object.keys(dateWhere).length ? { createdAt: dateWhere } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 1500,
    });

    const entries = rawRows
      .map((row: any) => {
        const u = usersById.get(String(row.userId)) || null;
        const parentId = u ? extractParentId(u) : null;
        const parentUser = parentId ? usersById.get(parentId) || null : null;
        const rawBucket = String(
          row.walletType || row.bucket || row.balanceType || "VIRTUAL"
        )
          .trim()
          .toUpperCase();
        const bucket = rawBucket === "ACTUAL" ? "ACTUAL" : "VIRTUAL";
        const type: "CREDIT" | "DEBIT" =
          String(row.type || row.direction || "CREDIT")
            .trim()
            .toUpperCase() === "DEBIT"
            ? "DEBIT"
            : "CREDIT";

        const source = String(row.source || row.channel || "PANEL");
        const remarks = String(
          row.remarks || row.note || row.description || ""
        );

        return {
          id: String(row.id),
          userId: String(row.userId),
          amount: Number(row.amount || 0),
          type,
          bucket,
          source,
          remarks,
          createdAt: row.createdAt,
          user: u
            ? {
                id: String(u.id),
                name: u.name || null,
                username: u.username || null,
                email: u.email || null,
                role: normalizeRole(u.role),
                parentId,
                parentName: parentUser
                  ? parentUser.name || parentUser.username || parentUser.email
                  : null,
              }
            : null,
        };
      })
      .filter((row: any) => {
        if (!isWalletRechargeEntry(row.type, row.source, row.remarks)) {
          return false;
        }
        if (bucketFilter !== "ALL" && row.bucket !== bucketFilter) return false;
        const uRole = normalizeRole(row.user?.role);
        if (roleFilter !== "ALL" && uRole !== roleFilter) return false;
        if (!q) return true;
        const hay = [
          row.user?.name,
          row.user?.username,
          row.user?.email,
          row.user?.parentName,
          row.source,
          row.remarks,
          row.bucket,
          row.type,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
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
      selectableParents,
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