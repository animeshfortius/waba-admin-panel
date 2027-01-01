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
    combined.includes("wallet") ||
    combined.includes("unified");

  if (type === "CREDIT") {
    return hasRechargeSignal || !combined.trim();
  }

  return (
    combined.includes("reversal") ||
    combined.includes("revoke") ||
    combined.includes("recharge") ||
    combined.includes("unified")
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
    const typeFilter = (searchParams.get("type") || "ALL").trim().toUpperCase();
    const accountIdFilter = (
      searchParams.get("accountId") ||
      searchParams.get("parentId") ||
      ""
    ).trim();
    const fromDate = (searchParams.get("from") || "").trim();
    const toDate = (searchParams.get("to") || "").trim();

    let targetUserIds = new Set<string>(allowedScopeIds);
    let selectedAccount: {
      id: string;
      name: string;
      role: string;
      parentId: string | null;
      parentName: string | null;
    } | null = null;

    if (accountIdFilter) {
      if (!allowedScopeIds.has(accountIdFilter)) {
        return NextResponse.json(
          { success: false, error: "Selected account is outside your scope." },
          { status: 403 }
        );
      }
      const acc = usersById.get(accountIdFilter);
      const pId = acc ? extractParentId(acc) : null;
      const pUser = pId ? usersById.get(pId) : null;
      if (acc) {
        selectedAccount = {
          id: String(acc.id),
          name: acc.name || acc.username || acc.email || String(acc.id),
          role: normalizeRole(acc.role),
          parentId: pId,
          parentName: pUser
            ? pUser.name || pUser.username || pUser.email || String(pUser.id)
            : null,
        };
      }

      const subtree = collectDescendants(accountIdFilter, childrenMap);
      subtree.add(accountIdFilter);
      targetUserIds = new Set<string>(
        Array.from(subtree).filter((id) => allowedScopeIds.has(id))
      );
    }

    if (targetUserIds.size === 0) {
      return NextResponse.json({
        success: true,
        scope: isGlobalAdmin ? "ALL_ACCOUNTS" : "DOWNLINE",
        selectedAccount,
        entries: [],
        summary: { totalCredit: 0, totalDebit: 0 },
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
        const uRole = normalizeRole(u?.role);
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
          bucket: "Actual/Virtual",
          source,
          remarks,
          createdAt: row.createdAt,
          user: u
            ? {
                id: String(u.id),
                name: u.name || null,
                username: u.username || null,
                email: u.email || null,
                role: uRole,
                isDrillable:
                  uRole === "RESELLER" || uRole === "WHITE_LABEL_RESELLER",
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
          row.type,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });

    let totalCredit = 0;
    let totalDebit = 0;
    for (const e of entries) {
      const amt = Number(e.amount || 0);
      if (e.type === "DEBIT") totalDebit += amt;
      else totalCredit += amt;
    }

    return NextResponse.json({
      success: true,
      scope: isGlobalAdmin ? "ALL_ACCOUNTS" : "DOWNLINE",
      selectedAccount,
      entries,
      summary: { totalCredit, totalDebit },
    });
  } catch (err: any) {
    console.error("GET /api/admin/clients-wallet-history error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load ledger" },
      { status: 500 }
    );
  }
}