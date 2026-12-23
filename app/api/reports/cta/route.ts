export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

function formatIST(dateInput: Date | string | null | undefined) {
  if (!dateInput) return "N/A";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "N/A";
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function normalizePhoneDigits(val: unknown): string {
  return String(val || "").replace(/\D/g, "");
}

function extractCtaText(raw: any): string {
  const body = String(raw?.messageBody || raw?.text || "").trim();
  if (body) return body;

  const metaPayload = raw?.metadata || raw?.payload || null;
  if (typeof metaPayload === "string") {
    try {
      const parsed = JSON.parse(metaPayload);
      return (
        parsed?.button?.text ||
        parsed?.interactive?.button_reply?.title ||
        parsed?.interactive?.list_reply?.title ||
        parsed?.text?.body ||
        "CTA Click"
      );
    } catch {
      return "CTA Click";
    }
  }

  if (metaPayload && typeof metaPayload === "object") {
    return (
      metaPayload?.button?.text ||
      metaPayload?.interactive?.button_reply?.title ||
      metaPayload?.interactive?.list_reply?.title ||
      metaPayload?.text?.body ||
      "CTA Click"
    );
  }

  return "CTA Click";
}

export async function GET(req: Request) {
  try {
    await headers();

    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const campaignName = searchParams.get("campaignName")?.trim() || "";
    const templateName = searchParams.get("templateName")?.trim() || "";
    const requestedUserId = searchParams.get("userId")?.trim() || "";

    const ownerWhere = getOwnerWhere(tenant);
    const scopedWhere: any = { ...ownerWhere };

    if (
      requestedUserId &&
      requestedUserId !== "ALL" &&
      requestedUserId !== "undefined" &&
      requestedUserId !== "null"
    ) {
      if (
        !tenant.isSuperAdmin &&
        !tenant.allowedUserIds?.includes(requestedUserId)
      ) {
        return NextResponse.json(
          { success: false, error: "Access denied for requested user" },
          { status: 403 }
        );
      }
      scopedWhere.userId = requestedUserId;
    }

    const wabaAccounts = await prisma.wabaAccount.findMany({
      where: scopedWhere,
      select: {
        wabaId: true,
        phoneNumberId: true,
        displayPhone: true,
        displayName: true,
      },
    });

    const wabaByPhoneId = new Map<string, string>();
    for (const acc of wabaAccounts) {
      const cleanPid = String(acc.phoneNumberId || "").replace(/^PHONE_/, "");
      const label = acc.displayPhone || acc.displayName || acc.wabaId || "N/A";
      if (cleanPid) wabaByPhoneId.set(cleanPid, label);
      if (acc.phoneNumberId) wabaByPhoneId.set(acc.phoneNumberId, label);
    }

    const campaignLogs = campaignName
      ? await prisma.campaignLog.findMany({
          where: {
            ...scopedWhere,
            campaignName,
          },
          select: {
            recipient: true,
            templateName: true,
            channel: true,
          },
          take: 2000,
        })
      : [];

    const campaignPhones = new Set(
      campaignLogs
        .map((l) => normalizePhoneDigits(l.recipient))
        .filter(Boolean)
    );

    const rows: any[] = [];

    try {
      const inboundMessages = await prisma.chatMessage.findMany({
        where: {
          direction: "INBOUND",
          chatSession: scopedWhere,
        },
        include: {
          chatSession: {
            select: {
              customerPhone: true,
              customerName: true,
              channel: true,
              phoneNumberId: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });

      for (const msg of inboundMessages) {
        const sess = msg.chatSession;
        const senderPhone = sess?.customerPhone || "N/A";
        const senderDigits = normalizePhoneDigits(senderPhone);
        const msgType = String(msg.messageType || "").toLowerCase();

        const isInteractiveOrButton =
          msgType.includes("button") ||
          msgType.includes("interactive") ||
          msgType.includes("cta") ||
          msgType.includes("quick_reply") ||
          msgType.includes("nfm_reply");

        const matchesCampaignAudience =
          campaignPhones.size > 0 && campaignPhones.has(senderDigits);

        if (
          campaignPhones.size > 0 &&
          !matchesCampaignAudience &&
          !isInteractiveOrButton
        ) {
          continue;
        }

        const cleanPid = String(sess?.phoneNumberId || "").replace(
          /^PHONE_/,
          ""
        );
        const wabaNumber =
          wabaByPhoneId.get(cleanPid) ||
          wabaByPhoneId.get(sess?.phoneNumberId || "") ||
          sess?.channel ||
          campaignLogs[0]?.channel ||
          "N/A";

        rows.push({
          id: msg.id,
          datetime: formatIST(msg.createdAt),
          createdAt: msg.createdAt,
          senderNumber: senderPhone,
          wabaNumber,
          responseText: extractCtaText(msg),
          templateName:
            templateName || campaignLogs[0]?.templateName || "N/A",
          profileName: sess?.customerName || "WhatsApp User",
          campaignName,
        });
      }
    } catch (chatErr) {
      console.error("[Reports CTA] Failed to query inbound ChatMessage:", chatErr);
    }

    return NextResponse.json(
      {
        success: true,
        campaignName,
        templateName,
        rows,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: any) {
    console.error("CTA Report API Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to load CTA report",
        rows: [],
      },
      { status: 500 }
    );
  }
}