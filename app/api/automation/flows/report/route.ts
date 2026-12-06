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

export function formatWabaChannelSummary(acc: any, fallbackWabaId?: string, fallbackPhoneId?: string) {
  const phone = String(
    acc?.displayPhone || acc?.phoneNumber || fallbackPhoneId || "No Number"
  ).trim();
  const waba = String(acc?.wabaId || fallbackWabaId || "No WABA ID").trim();
  const displayName = String(
    acc?.displayName || acc?.name || acc?.businessName || "WABA Channel"
  ).trim();
  return `${phone} - ${waba} - ${displayName}`;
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

    const upperRole = String(user.role || "").toUpperCase();
    const isAdminLike =
      upperRole === "ADMIN" ||
      upperRole === "SUPER_ADMIN" ||
      upperRole === "SUPERADMIN";

    const { searchParams } = new URL(req.url);
    const flowId = String(searchParams.get("flowId") || "").trim();
    const metaFlowId = String(searchParams.get("metaFlowId") || "").trim();
    const wabaId = String(searchParams.get("wabaId") || "").trim();

    const dbAny = prisma as any;
    const flowDelegate = getFlowDelegate();
    const responseDelegate = getFlowResponseDelegate();

    // 1. Load onboarded WABA accounts
    let wabaAccounts: any[] = [];
    if (dbAny.wabaAccount?.findMany) {
      try {
        wabaAccounts = await dbAny.wabaAccount.findMany({
          where: !isAdminLike ? { userId: user.userId } : undefined,
          orderBy: { createdAt: "desc" },
        });
      } catch {
        wabaAccounts = await dbAny.wabaAccount.findMany().catch(() => []);
      }
    }

    const channelByWabaId = new Map<string, any>();
    for (const ch of wabaAccounts) {
      if (ch?.wabaId) channelByWabaId.set(String(ch.wabaId), ch);
    }

    // 2. Load flows reliably (with fallback if userId filter has no direct match)
    let flows: any[] = [];
    if (flowDelegate?.findMany) {
      try {
        flows = await flowDelegate.findMany({
          where: {
            ...(!isAdminLike ? { userId: user.userId } : {}),
            ...(wabaId ? { wabaId } : {}),
          },
          orderBy: { updatedAt: "desc" },
        });
      } catch {
        flows = await flowDelegate.findMany({
          where: wabaId ? { wabaId } : undefined,
          orderBy: { updatedAt: "desc" },
        });
      }

      if (flows.length === 0 && !wabaId) {
        flows = await flowDelegate.findMany({
          orderBy: { updatedAt: "desc" },
          take: 100,
        });
      }
    }

    // Also synthesize virtual flow records from responses if responses exist without flow record
    let rawResponsesAllScope: any[] = [];
    if (responseDelegate?.findMany) {
      rawResponsesAllScope = await responseDelegate.findMany({
        where: {
          ...(!isAdminLike ? { userId: user.userId } : {}),
          ...(wabaId ? { wabaId } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      });

      if (rawResponsesAllScope.length === 0 && !wabaId) {
        rawResponsesAllScope = await responseDelegate.findMany({
          orderBy: { createdAt: "desc" },
          take: 300,
        });
      }
    }

    const knownFlowKeys = new Set(
      flows.flatMap((f) => [f.id, f.metaFlowId].filter(Boolean))
    );
    for (const resp of rawResponsesAllScope) {
      const rFlowId = String(resp.flowId || "").trim();
      const rMetaId = String(resp.metaFlowId || "").trim();
      const key = rFlowId || rMetaId;
      if (key && !knownFlowKeys.has(key)) {
        knownFlowKeys.add(key);
        flows.push({
          id: rFlowId || rMetaId,
          metaFlowId: rMetaId || null,
          name: rMetaId ? `Meta Flow (${rMetaId})` : `Flow (${rFlowId})`,
          status: "PUBLISHED",
          wabaId: resp.wabaId || null,
          phoneNumberId: resp.phoneNumberId || null,
          screens: [],
        });
      }
    }

    const selectedFlow =
      flows.find((f) => flowId && String(f.id) === flowId) ||
      flows.find((f) => metaFlowId && String(f.metaFlowId) === metaFlowId) ||
      flows[0] ||
      null;

    const effectiveFlowId = flowId || selectedFlow?.id || "";
    const effectiveMetaFlowId = metaFlowId || selectedFlow?.metaFlowId || "";
    const effectiveWabaId = wabaId || selectedFlow?.wabaId || "";

    // Build lookup map for flow names
    const flowNameById = new Map<string, string>();
    for (const f of flows) {
      if (f.id) flowNameById.set(String(f.id), String(f.name || "Flow"));
      if (f.metaFlowId)
        flowNameById.set(String(f.metaFlowId), String(f.name || "Flow"));
    }

    // 3. Filter responses for selected flow (or show all responses in selected WABA if requested)
    const showAllInChannel = searchParams.get("allInChannel") === "true";
    let filteredRawResponses = rawResponsesAllScope;

    if (!showAllInChannel && (effectiveFlowId || effectiveMetaFlowId)) {
      const matched = rawResponsesAllScope.filter((r) => {
        const byId = effectiveFlowId && String(r.flowId || "") === effectiveFlowId;
        const byMeta =
          effectiveMetaFlowId &&
          String(r.metaFlowId || "") === effectiveMetaFlowId;
        return Boolean(byId || byMeta);
      });
      filteredRawResponses = matched;
    }

    // Fallback: inbound flow_response messages in ChatMessage
    if (filteredRawResponses.length === 0 && rawResponsesAllScope.length === 0) {
      const fallbackMsgs = await prisma.chatMessage.findMany({
        where: {
          direction: "INBOUND",
          messageType: "flow_response",
          ...(effectiveWabaId
            ? { chatSession: { wabaId: effectiveWabaId } }
            : {}),
        },
        include: {
          chatSession: {
            select: {
              id: true,
              customerPhone: true,
              customerName: true,
              wabaId: true,
              phoneNumberId: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });

      filteredRawResponses = fallbackMsgs.map((m) => ({
        id: m.id,
        flowId: effectiveFlowId || null,
        metaFlowId: effectiveMetaFlowId || null,
        wabaId: m.chatSession?.wabaId || effectiveWabaId || null,
        phoneNumberId: m.chatSession?.phoneNumberId || null,
        customerPhone: m.chatSession?.customerPhone || "",
        customerName: m.chatSession?.customerName || m.senderName || null,
        rawJson: m.rawJson || m.messageBody,
        parsedData: safeParseObj(m.rawJson),
        createdAt: m.createdAt,
      }));
    }

    // 4. Enrich each response with WABA channel summary, flow name & customer revert
    const enrichedResponses = await Promise.all(
      filteredRawResponses.map(async (item: any) => {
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

        const resolvedFlowName =
          flowNameById.get(String(item.flowId || "")) ||
          flowNameById.get(String(item.metaFlowId || "")) ||
          selectedFlow?.name ||
          "WhatsApp Flow";

        const ch = item.wabaId ? channelByWabaId.get(String(item.wabaId)) : null;
        const wabaChannelLabel = formatWabaChannelSummary(
          ch,
          item.wabaId,
          item.phoneNumberId
        );

        return {
          ...item,
          flowName: resolvedFlowName,
          wabaChannelLabel,
          parsedData,
          chatSessionId,
          revertCount,
          lastRevertText,
          lastRevertAt,
        };
      })
    );

    const formattedChannels = wabaAccounts.map((acc) => ({
      id: acc.id,
      wabaId: acc.wabaId,
      phoneNumberId: acc.phoneNumberId || null,
      displayPhone: acc.displayPhone || acc.phoneNumber || "",
      displayName: acc.displayName || acc.name || "WABA Channel",
      label: formatWabaChannelSummary(acc),
    }));

    const activeChannelObj =
      formattedChannels.find((c) => c.wabaId === effectiveWabaId) ||
      formattedChannels[0] ||
      null;

    return NextResponse.json(
      {
        success: true,
        wabaAccounts: formattedChannels,
        activeChannel: activeChannelObj,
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