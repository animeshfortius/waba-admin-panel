import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getTenantContext } from "@/lib/tenant-auth";
import { runMonthlyResellerRefundSettlement } from "@/lib/resellerMonthlyRefund";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function isAuthorizedCron(req: Request, tenant: any): boolean {
  const configuredSecret = String(process.env.CRON_SECRET || "").trim();
  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const customHeaderSecret = String(
    req.headers.get("x-cron-secret") || ""
  ).trim();

  if (configuredSecret) {
    if (
      bearerToken === configuredSecret ||
      customHeaderSecret === configuredSecret
    ) {
      return true;
    }
  }

  return Boolean(tenant?.isSuperAdmin);
}

function getIstDayAndTime(now: Date = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return {
    dayOfMonth: ist.getUTCDate(),
    hour: ist.getUTCHours(),
    minute: ist.getUTCMinutes(),
  };
}

async function handleCron(req: Request) {
  try {
    await headers();
    const tenant = await getTenantContext().catch(() => null);

    if (!isAuthorizedCron(req, tenant)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized cron trigger" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const strictTime = searchParams.get("strictTime") === "true";

    if (strictTime) {
      const istTime = getIstDayAndTime(new Date());
      if (
        istTime.dayOfMonth !== 1 ||
        istTime.hour !== 0 ||
        istTime.minute !== 1
      ) {
        return NextResponse.json({
          success: true,
          skipped: true,
          reason: `Not 1st of month at 00:01 AM IST (current IST day=${istTime.dayOfMonth}, time=${String(
            istTime.hour
          ).padStart(2, "0")}:${String(istTime.minute).padStart(2, "0")})`,
        });
      }
    }

    let bodyMonthKey: string | undefined;
    if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      if (typeof body?.monthKey === "string" && body.monthKey.trim()) {
        bodyMonthKey = body.monthKey.trim();
      }
    }

    const queryMonthKey = searchParams.get("monthKey")?.trim() || undefined;
    const monthKey = queryMonthKey || bodyMonthKey;

    const summary = await runMonthlyResellerRefundSettlement({ monthKey });

    return NextResponse.json(summary, { status: 200 });
  } catch (error: any) {
    console.error("Monthly Reseller Refund Cron Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to run monthly reseller refund cron",
      },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return handleCron(req);
}

export async function POST(req: Request) {
  return handleCron(req);
}