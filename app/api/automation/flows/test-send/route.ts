import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWhatsAppMessage } from "@/lib/metaAutomation";
import { getTenantContext } from "@/lib/tenant-auth";

function getFlowDelegate() {
  const p = prisma as any;
  return (
    p.whatsAppFlowRecord ||
    p.whatsappFlowRecord ||
    p.whatsAppFlow ||
    p.whatsappFlow ||
    p.flow ||
    null
  );
}

function cleanPhone(raw: string): string {
  const digits = String(raw || "").replace(/[^0-9]/g, "").trim();
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

function sanitizeScreenId(raw: unknown): string {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizeMetaScreenId(rawScreen: unknown, flowRecord?: any): string {
  const cleaned = sanitizeScreenId(rawScreen);
  if (cleaned) return cleaned;

  try {
    const rawJson = flowRecord?.flowJson;
    const parsed =
      typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
    const screens = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.screens)
      ? parsed.screens
      : [];
    if (screens.length > 0) {
      return "WELCOME_SCREEN";
    }
  } catch {
    // Fallback to WELCOME_SCREEN
  }

  return "WELCOME_SCREEN";
}

function sanitizeActionPayload(raw: unknown): Record<string, any> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw as Record<string, any>)) {
    const safeKey = String(k || "").trim();
    if (!safeKey || safeKey === "screen") continue;
    if (
      v === undefined ||
      typeof v === "function" ||
      typeof v === "symbol"
    ) {
      continue;
    }
    clean[safeKey] = v;
  }
  return clean;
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

    const body = await req.json().catch(() => ({}));
    const uid = String(
      (tenant as any)?.userId || (tenant as any)?.id || ""
    ).trim();

    if (!uid) {
      return NextResponse.json(
        { success: false, error: "Invalid tenant user context" },
        { status: 401 }
      );
    }

    const to = cleanPhone(body?.to);
    const flowId = String(body?.flowId || "").trim();
    const requestedMetaFlowId = String(body?.metaFlowId || "").trim();
    const requestedWabaId = String(body?.wabaId || "").trim();
    const ctaText =
      String(body?.ctaText || "Open Form").trim().slice(0, 20) || "Open Form";

    if (!to || to.length < 10) {
      return NextResponse.json(
        {
          success: false,
          error: "Please enter a valid 10+ digit recipient WhatsApp number.",
        },
        { status: 400 }
      );
    }

    const flowModel = getFlowDelegate();
    let flowRecord: any = null;

    if (flowModel?.findFirst && (flowId || requestedMetaFlowId)) {
      flowRecord = await flowModel.findFirst({
        where: {
          userId: uid,
          ...(requestedWabaId ? { wabaId: requestedWabaId } : {}),
          OR: [
            ...(flowId ? [{ id: flowId }] : []),
            ...(requestedMetaFlowId ? [{ metaFlowId: requestedMetaFlowId }] : []),
          ],
        },
      });

      if (!flowRecord && (flowId || requestedMetaFlowId)) {
        flowRecord = await flowModel.findFirst({
          where: {
            userId: uid,
            OR: [
              ...(flowId ? [{ id: flowId }] : []),
              ...(requestedMetaFlowId ? [{ metaFlowId: requestedMetaFlowId }] : []),
            ],
          },
        });
      }
    }

    const metaFlowId = String(
      flowRecord?.metaFlowId || requestedMetaFlowId || ""
    ).trim();
    if (!metaFlowId) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Flow ID is missing. Publish or sync the flow first.",
        },
        { status: 400 }
      );
    }

    const screen = normalizeMetaScreenId(body?.screen, flowRecord);
    const wabaIdToMatch = String(
      flowRecord?.wabaId || requestedWabaId || ""
    ).trim();

    const accounts = await prisma.wabaAccount.findMany({
      where: { userId: uid },
      orderBy: { createdAt: "desc" },
    });

    const matchedAcc: any =
      (wabaIdToMatch
        ? accounts.find(
            (a: any) => String(a?.wabaId || "").trim() === wabaIdToMatch
          )
        : null) || accounts[0];

    const phoneNumberId = String(
      flowRecord?.phoneNumberId || matchedAcc?.phoneNumberId || ""
    ).trim();
    const accessToken = String(matchedAcc?.accessToken || "").trim();

    if (!phoneNumberId || !accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: "Onboarded WABA Phone Number ID or Access Token missing.",
        },
        { status: 400 }
      );
    }

    const flowToken = `flow_test_${Date.now()}`;
    const flowStatus = String(flowRecord?.status || "").toUpperCase();
    const isDraft = flowStatus === "DRAFT";
    const campaignLabel = String(
      body?.campaignName || flowRecord?.name || "WhatsApp Flow"
    ).trim();
    const messageBodyText =
      String(body?.bodyText || "").trim() ||
      `Please complete: ${flowRecord?.name || "WhatsApp Flow"}`;
    const headerText = String(body?.headerText || "").trim();
    const footerText = String(body?.footerText || "").trim();
    const extraPayload = sanitizeActionPayload(body?.actionPayload);

    const metaResponse = await sendWhatsAppMessage({
      phoneNumberId,
      accessToken,
      to,
      payload: {
        type: "interactive",
        interactive: {
          type: "flow",
          ...(headerText
            ? {
                header: {
                  type: "text",
                  text: headerText.slice(0, 60),
                },
              }
            : {}),
          body: {
            text: messageBodyText.slice(0, 1024),
          },
          ...(footerText
            ? {
                footer: {
                  text: footerText.slice(0, 60),
                },
              }
            : {}),
          action: {
            name: "flow",
            parameters: {
              flow_message_version: "3",
              flow_token: flowToken,
              flow_id: metaFlowId,
              flow_cta: ctaText,
              flow_action: "navigate",
              flow_action_payload: {
                screen,
                ...extraPayload,
              },
              ...(isDraft ? { mode: "draft" } : {}),
            },
          },
        },
      },
    });

    const messageId =
      metaResponse?.messages?.[0]?.id || metaResponse?.id || null;

    if (!messageId && metaResponse?.error) {
      return NextResponse.json(
        {
          success: false,
          error:
            metaResponse.error?.message || "Meta rejected test flow message.",
        },
        { status: 400 }
      );
    }

    const cleanPhoneId = String(phoneNumberId).replace(/^PHONE_/, "").trim();
    const channelLabel =
      matchedAcc?.displayName ||
      matchedAcc?.displayPhone ||
      cleanPhoneId ||
      "WhatsApp Channel";

    try {
      await prisma.campaignLog.create({
        data: {
          userId: uid,
          campaignName: campaignLabel,
          channel: channelLabel,
          recipient: to,
          status: "SENT",
          messageId,
          templateName: `FLOW_${metaFlowId}`,
          cost: 0,
          sentAt: new Date(),
        },
      });
    } catch (logErr) {
      console.error("Flow Test Send campaignLog error:", logErr);
    }

    return NextResponse.json({
      success: true,
      to,
      messageId,
      flowToken,
      screen,
      mode: isDraft ? "draft" : "published",
      campaignName: campaignLabel,
    });
  } catch (error: any) {
    console.error("Flow Test Send Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to send test flow.",
      },
      { status: 500 }
    );
  }
}