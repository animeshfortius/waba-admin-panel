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

export async function POST(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const uid = String((tenant as any)?.userId || (tenant as any)?.id || "").trim();
    const to = cleanPhone(body?.to);
    const flowId = String(body?.flowId || "").trim();
    const requestedMetaFlowId = String(body?.metaFlowId || "").trim();
    const requestedWabaId = String(body?.wabaId || "").trim();
    const ctaText =
      String(body?.ctaText || "Open Form").trim().slice(0, 20) || "Open Form";
    const screen =
      String(body?.screen || "WELCOME_SCREEN").trim() || "WELCOME_SCREEN";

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

    if (flowModel && (flowId || requestedMetaFlowId)) {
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

    const metaFlowId = String(
      flowRecord?.metaFlowId || requestedMetaFlowId || ""
    ).trim();
    if (!metaFlowId) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Flow ID is missing. Publish the flow first.",
        },
        { status: 400 }
      );
    }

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
          error:
            "Onboarded WABA Phone Number ID or Access Token missing.",
        },
        { status: 400 }
      );
    }

    const flowToken = `flow_test_${Date.now()}`;
    const isDraft = String(flowRecord?.status || "").toUpperCase() === "DRAFT";

    const metaResponse = await sendWhatsAppMessage({
      phoneNumberId,
      accessToken,
      to,
      payload: {
        type: "interactive",
        interactive: {
          type: "flow",
          body: {
            text: `Please complete: ${flowRecord?.name || "WhatsApp Flow"}`,
          },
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
            metaResponse.error?.message ||
            "Meta rejected test flow message.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      to,
      messageId,
      flowToken,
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