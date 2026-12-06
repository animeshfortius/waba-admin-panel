import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || "fortius_super_secret_key_2026"
);

async function getCurrentUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return {
      userId: String(payload.userId || ""),
      role: String(payload.role || "USER"),
    };
  } catch {
    return null;
  }
}

function getFlowDelegate() {
  const db = prisma as any;
  return db.whatsAppFlowRecord || db.whatsAppFlow || db.whatsappFlow || null;
}

function getFlowResponseDelegate() {
  const db = prisma as any;
  return (
    db.whatsAppFlowResponse ||
    db.whatsappFlowResponse ||
    db.flowResponse ||
    null
  );
}

function safeParseObj(input: any): Record<string, any> | null {
  if (!input) return null;
  if (typeof input === "object" && !Array.isArray(input)) return input;
  if (typeof input === "string") {
    try {
      const parsed = JSON.parse(input);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : null;
    } catch {
      return null;
    }
  }
  return null;
}

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user?.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const isSuperAdmin =
      user.role === "ADMIN" || user.role === "SUPER_ADMIN";

    const { searchParams } = new URL(req.url);
    const flowId = String(searchParams.get("flowId") || "").trim();
    const metaFlowId = String(searchParams.get("metaFlowId") || "").trim();
    const wabaId = String(searchParams.get("wabaId") || "").trim();

    const flowDelegate = getFlowDelegate();
    const responseDelegate = getFlowResponseDelegate();

    // 1. Load accessible flows for dropdown switcher
    let flows: any[] = [];
    if (flowDelegate) {
      flows = await flowDelegate.findMany({
        where: {
          ...(!isSuperAdmin ? { userId: user.userId } : {}),
          ...(wabaId ? { wabaId } : {}),
        },
        orderBy: { updatedAt: "desc" },
      });
    }

    const selectedFlow =
      flows.find((f) => flowId && f.id === flowId) ||
      flows.find((f) => metaFlowId && f.metaFlowId === metaFlowId) ||
      flows[0] ||
      null;

    const effectiveFlowId = flowId || selectedFlow?.id || "";
    const effectiveMetaFlowId = metaFlowId || selectedFlow?.metaFlowId || "";
    const effectiveWabaId = wabaId || selectedFlow?.wabaId || "";

    // 2. Fetch responses from dedicated flow response table
    let rawResponses: any[] = [];
    if (responseDelegate && (effectiveFlowId || effectiveMetaFlowId || effectiveWabaId)) {
      const orConditions: any[] = [];
      if (effectiveFlowId) orConditions.push({ flowId: effectiveFlowId });
      if (effectiveMetaFlowId) orConditions.push({ metaFlowId: effectiveMetaFlowId });
      if (!effectiveFlowId && !effectiveMetaFlowId && effectiveWabaId) {
        orConditions.push({ wabaId: effectiveWabaId });
      }

      rawResponses = await responseDelegate.findMany({
        where: {
          ...(!isSuperAdmin ? { userId: user.userId } : {}),
          ...(orConditions.length > 0 ? { OR: orConditions } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 250,
      });
    }

    // Fallback: also check inbound flow_response messages in ChatMessage if table had none
    if (rawResponses.length === 0) {
      const fallbackMsgs = await prisma.chatMessage.findMany({
        where: {
          direction: "INBOUND",
          messageType: "flow_response",
          chatSession: {
            ...(!isSuperAdmin ? { userId: user.userId } : {}),
            ...(effectiveWabaId ? { wabaId: effectiveWabaId } : {}),
          },
        },
        include: {
          chatSession: {
            select: {
              id: true,
              customerPhone: true,
              customerName: true,
              wabaId: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });

      rawResponses = fallbackMsgs.map((m) => ({
        id: m.id,
        flowId: effectiveFlowId || null,
        metaFlowId: effectiveMetaFlowId || null,
        wabaId: m.chatSession?.wabaId || effectiveWabaId || null,
        customerPhone: m.chatSession?.customerPhone || "",
        customerName: m.chatSession?.customerName || m.senderName || null,
        rawJson: m.rawJson || m.messageBody,
        parsedData: safeParseObj(m.rawJson),
        createdAt: m.createdAt,
      }));
    }

    // 3. Attach customer's latest revert message after each flow submission
    const enrichedResponses = await Promise.all(
      rawResponses.map(async (item: any) => {
        const cleanDigits = String(item.customerPhone || "")
          .replace(/\D/g, "")
          .slice(-10);

        let lastRevertText: string | null = null;
        let lastRevertAt: string | null = null;
        let chatSessionId: string | null = null;
        let revertCount = 0;

        if (cleanDigits.length >= 10) {
          const session = await prisma.chatSession.findFirst({
            where: {
              customerPhone: { contains: cleanDigits },
              ...(item.wabaId ? { wabaId: item.wabaId } : {}),
            },
            orderBy: { lastMessageAt: "desc" },
            select: { id: true },
          });

          if (session) {
            chatSessionId = session.id;
            const revertsAfterSubmit = await prisma.chatMessage.findMany({
              where: {
                chatSessionId: session.id,
                direction: "INBOUND",
                messageType: { not: "flow_response" },
                createdAt: { gt: new Date(item.createdAt) },
              },
              orderBy: { createdAt: "desc" },
              take: 20,
              select: {
                messageBody: true,
                messageType: true,
                createdAt: true,
              },
            });

            revertCount = revertsAfterSubmit.length;
            const latestRevert = revertsAfterSubmit[0];
            if (latestRevert) {
              lastRevertText =
                latestRevert.messageBody || `[${latestRevert.messageType}]`;
              lastRevertAt = latestRevert.createdAt.toISOString();
            }
          }
        }

        const parsedData =
          safeParseObj(item.parsedData) || safeParseObj(item.rawJson);

        return {
          ...item,
          parsedData,
          chatSessionId,
          revertCount,
          lastRevertText,
          lastRevertAt,
        };
      })
    );

    return NextResponse.json(
      {
        success: true,
        flows,
        selectedFlow,
        responses: enrichedResponses,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Flow Report GET Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load flow report" },
      { status: 500 }
    );
  }
}