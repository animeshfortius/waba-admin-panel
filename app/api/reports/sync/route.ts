import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";
import { resolveCategoryRate } from "@/lib/billingDeduction";

const META_GRAPH_VERSION =
  process.env.META_GRAPH_API_VERSION?.trim() || "v21.0";

function roundCost4(val: unknown): number {
  const num = Number(val ?? 0);
  return Number.isFinite(num) ? Number(num.toFixed(4)) : 0;
}

function inferCategoryFromLog(log: any): string {
  const tpl = String(log?.templateName || "").toUpperCase();
  const cmp = String(log?.campaignName || "").toUpperCase();
  const cat = String(
    log?.category || log?.messageCategory || ""
  ).toUpperCase();

  if (
    cat === "UTILITY" ||
    tpl.includes("UTILITY") ||
    tpl.includes("ADDRESS")
  ) {
    return "UTILITY";
  }
  if (
    cat === "SERVICE" ||
    tpl.includes("SERVICE") ||
    tpl.startsWith("FLOW_") ||
    cmp.includes("SERVICE") ||
    cmp.includes("DIRECT_CHAT") ||
    cmp.includes("FLOW")
  ) {
    return "SERVICE";
  }
  if (
    cat === "AUTHENTICATION" ||
    cat === "AUTH" ||
    tpl.includes("OTP") ||
    tpl.includes("AUTH")
  ) {
    return "AUTHENTICATION";
  }
  return "MARKETING";
}

function formatMetaSyncError(metaData: any, fallbackMessage: string): string {
  const errObj = metaData?.error || metaData || {};
  const code = errObj?.code ?? errObj?.error_code ?? "";
  const message =
    String(
      errObj?.message || errObj?.error_data?.details || fallbackMessage || ""
    ).trim() || "Meta insights API error";

  const cleanCode = String(code || "").trim();
  return cleanCode && !message.includes(cleanCode)
    ? `[Error ${cleanCode}] ${message}`
    : message;
}

function extractLifetimeMetric(metaData: any, metricName: string): number {
  const list = Array.isArray(metaData?.data) ? metaData.data : [];
  const item = list.find((m: any) => String(m?.name || "") === metricName);
  if (!item) return 0;

  if (Array.isArray(item.values) && item.values.length > 0) {
    const lastVal = item.values[item.values.length - 1]?.value;
    const num = Number(lastVal ?? 0);
    return Number.isFinite(num) ? num : 0;
  }

  const directVal = Number(item?.value ?? 0);
  return Number.isFinite(directVal) ? directVal : 0;
}

export async function POST(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const body = await req.json().catch(() => ({}));
    const requestedUserId = body?.userId ? String(body.userId).trim() : "";

    const targetUserId =
      requestedUserId &&
      requestedUserId !== "undefined" &&
      requestedUserId !== "null" &&
      (tenant.isSuperAdmin || tenant.allowedUserIds?.includes(requestedUserId))
        ? requestedUserId
        : String(tenant.userId || "").trim();

    if (!targetUserId) {
      return NextResponse.json(
        { success: false, error: "User ID is required" },
        { status: 400 }
      );
    }

    const wabaWhere: any = tenant.isSuperAdmin
      ? { userId: targetUserId }
      : { ...ownerWhere, userId: targetUserId };

    const [wabaAccounts, targetUser] = await Promise.all([
      prisma.wabaAccount.findMany({
        where: wabaWhere,
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.findUnique({
        where: { id: targetUserId },
        select: {
          id: true,
          perMsgRate: true,
          utilityRate: true,
          serviceRate: true,
          authRate: true,
        },
      }),
    ]);

    if (wabaAccounts.length === 0) {
      return NextResponse.json(
        { success: false, error: "No WABA accounts found for sync" },
        { status: 404 }
      );
    }

    let syncedCount = 0;
    const errors: { wabaId: string; errorCode?: string; error: string }[] = [];
    const syncedInsights: {
      wabaId: string;
      phoneNumberId?: string | null;
      sent: number;
      delivered: number;
      read: number;
      updatedLogs: number;
    }[] = [];

    for (const acc of wabaAccounts) {
      const token = String(acc.accessToken || "").trim();
      const cleanWabaId = String(acc.wabaId || "")
        .replace(/^WABA_/i, "")
        .trim();

      if (!cleanWabaId || !token || token.startsWith("mock_token")) {
        errors.push({
          wabaId: acc.wabaId,
          errorCode: "MISSING_CREDENTIALS",
          error:
            "[Error MISSING_CREDENTIALS] Missing valid Meta access token or WABA ID",
        });
        continue;
      }

      try {
        const metaRes = await fetch(
          `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
            cleanWabaId
          )}/insights?metric=messages_sent,messages_delivered,messages_read&period=lifetime`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
            signal: AbortSignal.timeout(20000),
          }
        );
        const metaData = await metaRes.json().catch(() => ({}));

        if (!metaRes.ok || metaData?.error) {
          const errCode = String(
            metaData?.error?.code ?? metaData?.error?.error_code ?? ""
          ).trim();
          errors.push({
            wabaId: acc.wabaId,
            errorCode: errCode || undefined,
            error: formatMetaSyncError(metaData, "Meta insights API error"),
          });
          continue;
        }

        const sent = extractLifetimeMetric(metaData, "messages_sent");
        const delivered = extractLifetimeMetric(metaData, "messages_delivered");
        const read = extractLifetimeMetric(metaData, "messages_read");

        let updatedLogs = 0;
        if (acc.phoneNumberId) {
          const cleanPhoneId = String(acc.phoneNumberId).replace(/^PHONE_/, "");
          const channelCandidates = Array.from(
            new Set(
              [
                acc.phoneNumberId,
                cleanPhoneId,
                acc.displayPhone,
                acc.displayName,
                acc.wabaId,
              ].filter(Boolean)
            )
          ) as string[];

          const logWhere: any = {
            userId: targetUserId,
            OR: [
              { phoneNumberId: { in: [acc.phoneNumberId, cleanPhoneId] } },
              { channel: { in: channelCandidates } },
            ],
          };

          const nowTs = new Date();

          if (read > 0) {
            const resRead = await prisma.campaignLog.updateMany({
              where: {
                ...logWhere,
                status: { in: ["SENT", "DELIVERED", "sent", "delivered"] },
              },
              data: {
                status: "READ",
                readAt: nowTs,
              },
            });
            updatedLogs += resRead.count;
          }

          if (delivered > 0) {
            const pendingDelLogs = await prisma.campaignLog.findMany({
              where: {
                ...logWhere,
                status: { in: ["SENT", "sent"] },
                deliveredAt: null,
              },
              select: {
                id: true,
                cost: true,
                templateName: true,
                campaignName: true,
              },
            });

            for (const pLog of pendingDelLogs) {
              const prevCost = roundCost4(pLog.cost);
              const isFlowLog = String(pLog.templateName || "")
                .toUpperCase()
                .startsWith("FLOW_");
              const computedCost =
                prevCost > 0
                  ? prevCost
                  : !isFlowLog && targetUser
                    ? roundCost4(
                        resolveCategoryRate(
                          targetUser,
                          inferCategoryFromLog(pLog)
                        )
                      )
                    : 0;

              await prisma.campaignLog.update({
                where: { id: pLog.id },
                data: {
                  status: "DELIVERED",
                  deliveredAt: nowTs,
                  ...(computedCost > 0 ? { cost: computedCost } : {}),
                },
              });
              updatedLogs += 1;
            }
          }
        }

        syncedInsights.push({
          wabaId: acc.wabaId,
          phoneNumberId: acc.phoneNumberId,
          sent,
          delivered,
          read,
          updatedLogs,
        });

        syncedCount++;
      } catch (metaErr: any) {
        console.error(`Meta sync error for WABA ${acc.wabaId}:`, metaErr);
        const errCode = String(metaErr?.code || "").trim();
        errors.push({
          wabaId: acc.wabaId,
          errorCode: errCode || undefined,
          error: formatMetaSyncError(
            { error: { code: errCode, message: metaErr?.message } },
            "Network error during Meta sync"
          ),
        });
      }
    }

    const isSuccess = syncedCount > 0;

    return NextResponse.json(
      {
        success: isSuccess,
        syncedCount,
        insights: syncedInsights,
        errors,
        message: isSuccess
          ? `Successfully synced live reports from Meta for ${syncedCount} account(s)!`
          : errors[0]?.error || "Failed to sync reports from Meta",
      },
      {
        status: isSuccess ? 200 : 207,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: any) {
    console.error("Report Sync Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to sync reports" },
      { status: 500 }
    );
  }
}