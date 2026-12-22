import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { processAutomationWebhook } from "@/lib/automationEngine";
import { executeChatbotIncoming } from "@/lib/chatbot-engine";
import { handleAiLiveChatReply } from "@/lib/aiChatAutoReply";
import {
  deductMessageBalance,
  refundMessageBalance,
  resolveCategoryRate,
} from "@/lib/billingDeduction";
import {
  downloadMetaMediaToLocal,
  recordInboundServiceMessage,
  WINDOW_DURATION_MS,
} from "@/lib/liveChatService";

const FREE_SERVICE_QUOTA_LIMIT = 1000;

const STATUS_RANK: Record<string, number> = {
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
  FAILED: 2,
};

function roundCost4(val: unknown): number {
  const num = Number(val ?? 0);
  return Number.isFinite(num) ? Number(num.toFixed(4)) : 0;
}

function normalizeStatus(rawStatus?: string): string {
  const s = String(rawStatus || "").trim().toUpperCase();
  if (s === "DELIVERED") return "DELIVERED";
  if (s === "READ") return "READ";
  if (s === "FAILED") return "FAILED";
  if (s === "SENT") return "SENT";
  return s || "SENT";
}

function shouldAdvanceStatus(
  currentStatus?: string | null,
  nextStatus?: string
): boolean {
  const curr = normalizeStatus(currentStatus || "SENT");
  const next = normalizeStatus(nextStatus || "SENT");
  if (curr === "FAILED" && next === "FAILED") return true;
  if (curr === "FAILED" && (next === "DELIVERED" || next === "READ")) return false;
  if (next === "FAILED") return curr !== "READ";
  return (STATUS_RANK[next] || 0) >= (STATUS_RANK[curr] || 0);
}

function serializeMetaError(firstErr: any) {
  if (!firstErr) return "Message delivery failed by Meta";
  return JSON.stringify({
    code: firstErr.code || "",
    title: firstErr.title || "",
    message: firstErr.message || "",
    details: firstErr.error_data?.details || "",
  });
}

function normalizeDownloadedMediaUrl(rawUrl?: string | null): string | null {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  const match = trimmed.match(/^\/uploads\/(?:live-chat\/)?([^/?#]+)/i);
  if (match?.[1]) {
    return `/api/uploads/${match[1]}`;
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function safeParseJson(input: any, depth = 0): any {
  if (input === null || input === undefined) return null;
  if (typeof input === "object") return input;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return null;
    if (depth >= 3) return { raw: trimmed };
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "string") {
        return safeParseJson(parsed, depth + 1);
      }
      return parsed;
    } catch {
      return depth === 0 ? { raw: trimmed } : null;
    }
  }
  return { value: input };
}

function normalizeFlowResponseData(parsed: any): Record<string, any> | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }

  const flat: Record<string, any> = {};
  const visited = new WeakSet<object>();

  const walk = (obj: any, prefix = "", depth = 0) => {
    if (!obj || typeof obj !== "object" || depth > 10) return;
    if (visited.has(obj)) return;
    visited.add(obj);

    if (Array.isArray(obj)) {
      const targetKey = prefix || "selection";
      flat[targetKey] = obj
        .map((item) =>
          typeof item === "object" && item !== null
            ? item.title || item.label || item.name || item.id || JSON.stringify(item)
            : String(item)
        )
        .join(", ");
      return;
    }

    for (const [key, val] of Object.entries(obj)) {
      if (val === undefined || val === null) continue;
      const cleanKey = prefix ? `${prefix}_${key}` : key;

      if (typeof val === "string") {
        const trimmed = val.trim();
        if (
          (trimmed.startsWith("{") || trimmed.startsWith("[")) &&
          depth < 4
        ) {
          const maybeNested = safeParseJson(trimmed, depth + 1);
          if (maybeNested && typeof maybeNested === "object") {
            walk(maybeNested, prefix, depth + 1);
            continue;
          }
        }
      }

      if (typeof val === "object" && !(val instanceof Date)) {
        walk(val, cleanKey, depth + 1);
      } else {
        if (flat[cleanKey] === undefined) flat[cleanKey] = val;
        if (flat[key] === undefined) {
          flat[key] = val;
        }
      }
    }
  };

  walk(parsed, "", 0);
  return Object.keys(flat).length > 0 ? flat : parsed;
}

function formatReadableFlowAnswers(parsed: any): string {
  if (!parsed || typeof parsed !== "object") return "";
  const entries = Object.entries(parsed).filter(
    ([k]) => !["flow_token", "version"].includes(String(k).toLowerCase())
  );
  if (entries.length === 0) return "";
  return entries
    .map(([key, val]) => {
      const displayVal =
        typeof val === "object" && val !== null
          ? JSON.stringify(val)
          : String(val ?? "");
      return `${key}: ${displayVal}`;
    })
    .join(" | ");
}

function parseInboundPayload(msgObj: any) {
  const type = String(msgObj?.type || "text").toLowerCase();

  if (type === "text") {
    return {
      messageType: "text",
      messageBody: msgObj.text?.body || "",
      interactiveId: "",
      interactiveTitle: "",
      mediaId: undefined,
      mimeType: null as string | null,
      fileName: null as string | null,
      latitude: null as number | null,
      longitude: null as number | null,
      locationName: null as string | null,
      locationAddress: null as string | null,
      isInteractiveOrText: Boolean(msgObj.text?.body),
      flowReply: null as {
        flowToken: string | null;
        rawJson: string;
        parsedData: any;
        readableSummary: string;
      } | null,
      orderPayload: null as {
        catalogId: string;
        text: string | null;
        productItems: any[];
        totalItems: number;
        totalAmount: number;
        currency: string;
      } | null,
    };
  }

  if (type === "image") {
    const cleanName = msgObj.image?.id
      ? `${msgObj.image.id}.jpg`
      : `image_${Date.now()}.jpg`;
    return {
      messageType: "image",
      messageBody: msgObj.image?.caption || "",
      interactiveId: "",
      interactiveTitle: "",
      mediaId: msgObj.image?.id as string | undefined,
      mimeType: (msgObj.image?.mime_type as string) || "image/jpeg",
      fileName: cleanName,
      latitude: null,
      longitude: null,
      locationName: null,
      locationAddress: null,
      isInteractiveOrText: false,
      flowReply: null,
      orderPayload: null,
    };
  }

  if (type === "video") {
    const cleanName = msgObj.video?.id
      ? `${msgObj.video.id}.mp4`
      : `video_${Date.now()}.mp4`;
    return {
      messageType: "video",
      messageBody: msgObj.video?.caption || "",
      interactiveId: "",
      interactiveTitle: "",
      mediaId: msgObj.video?.id as string | undefined,
      mimeType: (msgObj.video?.mime_type as string) || "video/mp4",
      fileName: cleanName,
      latitude: null,
      longitude: null,
      locationName: null,
      locationAddress: null,
      isInteractiveOrText: false,
      flowReply: null,
      orderPayload: null,
    };
  }

  if (type === "document") {
    const rawDocName = String(
      msgObj.document?.filename || `document_${Date.now()}`
    ).replace(/[^a-zA-Z0-9._-]/g, "_");
    return {
      messageType: "document",
      messageBody: msgObj.document?.caption || rawDocName,
      interactiveId: "",
      interactiveTitle: "",
      mediaId: msgObj.document?.id as string | undefined,
      mimeType:
        (msgObj.document?.mime_type as string) || "application/octet-stream",
      fileName: rawDocName,
      latitude: null,
      longitude: null,
      locationName: null,
      locationAddress: null,
      isInteractiveOrText: false,
      flowReply: null,
      orderPayload: null,
    };
  }

  if (type === "audio") {
    const mime = String(msgObj.audio?.mime_type || "audio/ogg").toLowerCase();
    const ext =
      mime.includes("mp4") || mime.includes("m4a")
        ? "m4a"
        : mime.includes("mpeg") || mime.includes("mp3")
        ? "mp3"
        : mime.includes("webm")
        ? "webm"
        : "ogg";
    const cleanAudioName = msgObj.audio?.id
      ? `${msgObj.audio.id}.${ext}`
      : `audio_${Date.now()}.${ext}`;
    return {
      messageType: "audio",
      messageBody: "",
      interactiveId: "",
      interactiveTitle: "",
      mediaId: msgObj.audio?.id as string | undefined,
      mimeType: msgObj.audio?.mime_type || "audio/ogg",
      fileName: cleanAudioName,
      latitude: null,
      longitude: null,
      locationName: null,
      locationAddress: null,
      isInteractiveOrText: false,
      flowReply: null,
      orderPayload: null,
    };
  }

  if (type === "location") {
    const loc = msgObj.location || {};
    const lat = loc.latitude !== undefined ? Number(loc.latitude) : null;
    const lng = loc.longitude !== undefined ? Number(loc.longitude) : null;
    const locName = loc.name || loc.address || "Shared Location";
    return {
      messageType: "location",
      messageBody:
        loc.name || loc.address
          ? `${loc.name || ""} ${loc.address ? `(${loc.address})` : ""}`.trim()
          : "",
      interactiveId: "",
      interactiveTitle: locName,
      mediaId: undefined,
      mimeType: null,
      fileName: null,
      latitude: Number.isFinite(lat) ? lat : null,
      longitude: Number.isFinite(lng) ? lng : null,
      locationName: locName,
      locationAddress: loc.address || null,
      isInteractiveOrText: true,
      flowReply: null,
      orderPayload: null,
    };
  }

  if (type === "order" && msgObj.order) {
    const orderObj = msgObj.order;
    const productItems = Array.isArray(orderObj.product_items)
      ? orderObj.product_items
      : [];
    const totalItems = productItems.reduce(
      (sum: number, item: any) =>
        sum + Math.max(1, Number(item.quantity || 1)),
      0
    );
    const totalAmount = productItems.reduce(
      (sum: number, item: any) =>
        sum +
        Number(item.item_price || 0) * Math.max(1, Number(item.quantity || 1)),
      0
    );
    const currency = String(productItems[0]?.currency || "INR").toUpperCase();
    const itemSummary = productItems
      .map(
        (item: any) =>
          `${item.product_retailer_id || "SKU"} x${item.quantity || 1} (${currency} ${item.item_price || 0})`
      )
      .join(", ");

    const messageBody = itemSummary
      ? `Catalog Order (${totalItems} items): ${itemSummary} | Total: ${currency} ${totalAmount.toFixed(2)}`
      : `Catalog Order received (${orderObj.catalog_id || ""})`;

    return {
      messageType: "order",
      messageBody,
      interactiveId: String(orderObj.catalog_id || ""),
      interactiveTitle: messageBody,
      mediaId: undefined,
      mimeType: "application/json",
      fileName: "catalog-order.json",
      latitude: null,
      longitude: null,
      locationName: null,
      locationAddress: null,
      isInteractiveOrText: false,
      flowReply: null,
      orderPayload: {
        catalogId: String(orderObj.catalog_id || "").trim(),
        text: String(orderObj.text || "").trim() || null,
        productItems,
        totalItems,
        totalAmount,
        currency,
      },
    };
  }

  const nfmReply = msgObj?.interactive?.nfm_reply;
  if (type === "interactive" && nfmReply) {
    const rawResponseJson =
      typeof nfmReply.response_json === "string"
        ? nfmReply.response_json
        : JSON.stringify(nfmReply.response_json ?? nfmReply ?? {}, null, 2);
    const rawParsed = safeParseJson(nfmReply.response_json ?? nfmReply, 0);
    const parsedData = normalizeFlowResponseData(rawParsed) ?? rawParsed;
    const flowToken =
      typeof parsedData?.flow_token === "string"
        ? parsedData.flow_token
        : typeof rawParsed?.flow_token === "string"
        ? rawParsed.flow_token
        : null;

    let prettyRaw = rawResponseJson;
    try {
      if (typeof rawParsed === "object" && rawParsed !== null) {
        prettyRaw = JSON.stringify(rawParsed, null, 2);
      }
    } catch {
      prettyRaw = rawResponseJson;
    }

    const readableSummary = formatReadableFlowAnswers(parsedData);
    const messageBody = readableSummary
      ? `Flow Submitted: ${readableSummary}`
      : nfmReply.body || "Flow Submitted";

    return {
      messageType: "flow_response",
      messageBody,
      interactiveId: "nfm_reply",
      interactiveTitle: messageBody,
      mediaId: undefined,
      mimeType: "application/json",
      fileName: "flow-response.json",
      latitude: null,
      longitude: null,
      locationName: null,
      locationAddress: null,
      isInteractiveOrText: true,
      flowReply: {
        flowToken,
        rawJson: prettyRaw,
        parsedData,
        readableSummary,
      },
      orderPayload: null,
    };
  }

  const interactiveId =
    msgObj.interactive?.button_reply?.id ||
    msgObj.interactive?.list_reply?.id ||
    msgObj.button?.payload ||
    "";

  const interactiveTitle =
    msgObj.button?.text ||
    msgObj.interactive?.button_reply?.title ||
    msgObj.interactive?.list_reply?.title ||
    interactiveId ||
    "[Media / Interactive Message]";

  return {
    messageType: msgObj.type || "text",
    messageBody: interactiveTitle,
    interactiveId,
    interactiveTitle,
    mediaId: undefined,
    mimeType: null,
    fileName: null,
    latitude: null,
    longitude: null,
    locationName: null,
    locationAddress: null,
    isInteractiveOrText:
      interactiveTitle !== "[Media / Interactive Message]" ||
      Boolean(interactiveId),
    flowReply: null,
    orderPayload: null,
  };
}

async function findWabaByChannel(params: {
  phoneNumberId?: string;
  channelNumber?: string;
}) {
  const phoneNumberId = String(params.phoneNumberId || "").trim();
  const rawDigits = String(params.channelNumber || "").replace(/\D/g, "");
  const last10Digits = rawDigits.slice(-10);

  if (!phoneNumberId && !last10Digits) return null;

  if (phoneNumberId) {
    const exactByPhoneId = await prisma.wabaAccount.findFirst({
      where: { phoneNumberId },
    });
    if (exactByPhoneId) return exactByPhoneId;
  }

  if (last10Digits) {
    const candidates = await prisma.wabaAccount.findMany({
      where: { displayPhone: { contains: last10Digits } },
      take: 10,
    });
    const exactDigitsMatch = candidates.find(
      (c) => String(c.displayPhone || "").replace(/\D/g, "") === rawDigits
    );
    if (exactDigitsMatch) return exactDigitsMatch;
    if (candidates[0]) return candidates[0];
  }

  return null;
}

async function resolveScopedTemplateCategory(params: {
  templateName?: string | null;
  campaignName?: string | null;
  userId?: string | null;
}) {
  const tplName = String(params.templateName || "").trim();
  const cmpName = String(params.campaignName || "").toUpperCase();

  if (cmpName.includes("FLOW")) return "FLOW";
  if (cmpName.includes("BOT") || cmpName.includes("CHATBOT")) return "CHATBOT";

  if (tplName) {
    const userScopedTpl = params.userId
      ? await prisma.whatsAppTemplate.findFirst({
          where: {
            name: tplName,
            userId: params.userId,
          },
          select: { category: true },
        })
      : null;

    const tpl =
      userScopedTpl ||
      (await prisma.whatsAppTemplate.findFirst({
        where: { name: tplName },
        select: { category: true },
      }));

    if (tpl?.category) {
      const upperCat = String(tpl.category).toUpperCase();
      if (upperCat === "SERVICE" || tplName.toUpperCase().includes("SERVICE")) {
        return "SERVICE";
      }
      return upperCat;
    }
  }

  if (tplName.toUpperCase().includes("SERVICE") || cmpName.includes("SERVICE")) {
    return "SERVICE";
  }

  return "MARKETING";
}

async function resolveUserRateForLog(params: {
  userId: string;
  category: string;
}): Promise<number> {
  const account = await prisma.user.findUnique({
    where: { id: params.userId },
    select: {
      perMsgRate: true,
      utilityRate: true,
      serviceRate: true,
      authRate: true,
    },
  });
  if (!account) return 0;
  return roundCost4(resolveCategoryRate(account, params.category));
}

function buildFreeQuotaSummary(quotaState: any, fallbackCount = 1) {
  const rawUsed = Math.max(
    0,
    Number(
      quotaState?.freeServiceUsed ??
        quotaState?.monthlyServiceCount ??
        quotaState?.usedCount ??
        fallbackCount
    )
  );
  const limit = Math.max(
    1,
    Number(quotaState?.freeQuotaLimit ?? FREE_SERVICE_QUOTA_LIMIT)
  );
  const usedInTier = Math.min(rawUsed, limit);
  const remaining = Math.max(0, limit - usedInTier);
  const postFreeMessages = Math.max(0, rawUsed - limit);
  const isOverFreeQuota = Boolean(
    quotaState?.isOverMonthlyQuota ??
      (rawUsed >= limit || postFreeMessages > 0)
  );

  return {
    freeQuotaLimit: limit,
    freeServiceUsed: usedInTier,
    freeServiceRemaining: remaining,
    postFreeMessages,
    isOverFreeQuota,
  };
}

async function markSessionReverted(sessionId: string, atDate: Date) {
  if (!sessionId) return;
  try {
    await (prisma.chatSession.update as any)({
      where: { id: sessionId },
      data: {
        lastMessageAt: atDate,
        lastOutboundAt: atDate,
        revertedAt: atDate,
      },
    });
  } catch {
    try {
      await prisma.chatSession.update({
        where: { id: sessionId },
        data: {
          lastMessageAt: atDate,
        },
      });
    } catch {
      // Ignore if optional timestamp columns are not in Prisma schema
    }
  }
}

async function logBotOutboundToChatAndCampaign(params: {
  sessionId: string;
  userId: string;
  channelNumber: string;
  customerPhone: string;
  senderType: "BOT" | "AUTOMATION" | "AI";
  botRes: any;
  atDate: Date;
}) {
  const replyText = String(
    params.botRes?.replyText ||
      params.botRes?.message ||
      params.botRes?.text ||
      ""
  ).trim();
  const wabaMessageId = String(
    params.botRes?.messageId || params.botRes?.wabaMessageId || ""
  ).trim();

  if (!replyText && !wabaMessageId) return;

  try {
    await prisma.chatMessage.create({
      data: {
        chatSessionId: params.sessionId,
        direction: "OUTBOUND",
        senderType: params.senderType,
        senderName: params.senderType,
        messageBody: replyText || `[${params.senderType} Reply]`,
        messageType: "text",
        messageCategory: "SERVICE",
        cost: 0,
        status: "SENT",
        wabaMessageId: wabaMessageId || null,
        createdAt: params.atDate,
      },
    });
  } catch {
    // Ignore if duplicate wabaMessageId
  }

  if (wabaMessageId && params.userId && params.userId !== "admin") {
    try {
      const existing = await prisma.campaignLog.findFirst({
        where: { messageId: wabaMessageId },
        select: { id: true },
      });
      if (!existing) {
        await prisma.campaignLog.create({
          data: {
            userId: params.userId,
            campaignName:
              params.senderType === "BOT"
                ? "Chatbot_Auto_Reply"
                : params.senderType === "AUTOMATION"
                ? "Automation_Flow_Reply"
                : "AI_Auto_Reply",
            templateName: "Service_Bot_Reply",
            channel: params.channelNumber,
            recipient: params.customerPhone,
            status: "SENT",
            messageId: wabaMessageId,
            cost: 0,
            sentAt: params.atDate,
          },
        });
      }
    } catch {
      // Ignore campaign log insert issues
    }
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("hub.mode");
    const token = searchParams.get("hub.verify_token");
    const challenge = searchParams.get("hub.challenge");
    const VERIFY_TOKEN = process.env.WEBHOOK_VERIFY_TOKEN || "fortius_token";

    if (mode === "subscribe" && token === VERIFY_TOKEN) {
      return new NextResponse(challenge, {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }
    return new NextResponse("Forbidden", { status: 403 });
  } catch {
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body.object === "whatsapp_business_account") {
      for (const entry of body.entry || []) {
        for (const change of entry.changes || []) {
          if (change.field === "messages") {
            const value = change.value || {};
            const metadata = value.metadata || {};
            const phoneNumberId = metadata?.phone_number_id || "";
            const channelNumber =
              metadata?.display_phone_number || phoneNumberId || "Unknown";
            const cleanChannelDigits = channelNumber
              .replace(/\D/g, "")
              .slice(-10);

            if (Array.isArray(value.messages)) {
              for (const msgObj of value.messages) {
                const customerPhone = msgObj.from?.trim();
                const messageId = msgObj.id?.trim();
                const timestamp = msgObj.timestamp
                  ? new Date(Number(msgObj.timestamp) * 1000)
                  : new Date();

                if (messageId) {
                  const alreadyProcessed = await prisma.chatMessage.findFirst({
                    where: {
                      wabaMessageId: messageId,
                      direction: "INBOUND",
                    },
                    select: { id: true },
                  });
                  if (alreadyProcessed) {
                    continue;
                  }
                }

                const parsed = parseInboundPayload(msgObj);
                const messageText =
                  parsed.messageBody ||
                  (parsed.messageType === "image"
                    ? `[IMAGE: ${parsed.fileName || "image.jpg"}]`
                    : parsed.messageType === "video"
                    ? `[VIDEO: ${parsed.fileName || "video.mp4"}]`
                    : parsed.messageType === "audio"
                    ? `[AUDIO: ${parsed.fileName || "audio.ogg"}]`
                    : parsed.messageType === "document"
                    ? `[DOCUMENT: ${parsed.fileName || "document"}]`
                    : parsed.messageType === "location"
                    ? parsed.locationName || "Shared Location"
                    : "");

                const rawContactName = String(
                  value.contacts?.[0]?.profile?.name || ""
                ).trim();
                const contactName = rawContactName || customerPhone || null;

                if (customerPhone) {
                  try {
                    const wabaAccount = await findWabaByChannel({
                      phoneNumberId,
                      channelNumber,
                    });

                    const resolvedOwnerId = wabaAccount?.userId || "admin";
                    const windowExpiresAt = new Date(
                      timestamp.getTime() + WINDOW_DURATION_MS
                    );

                    const quotaState: any = await recordInboundServiceMessage({
                      userId: resolvedOwnerId,
                      wabaId: wabaAccount?.wabaId || null,
                      phoneNumberId:
                        phoneNumberId || wabaAccount?.phoneNumberId || null,
                    });
                    const quotaSummary = buildFreeQuotaSummary(quotaState);

                    let postFreeUnitCost = 0;
                    if (
                      quotaSummary.postFreeMessages > 0 &&
                      resolvedOwnerId !== "admin"
                    ) {
                      try {
                        const rate = await resolveUserRateForLog({
                          userId: resolvedOwnerId,
                          category: "SERVICE",
                        });
                        if (rate > 0) {
                          const ded = await deductMessageBalance({
                            userId: resolvedOwnerId,
                            category: "SERVICE",
                            units: 1,
                            phoneNumberId:
                              phoneNumberId ||
                              wabaAccount?.phoneNumberId ||
                              null,
                            description: `Post-1000 Free Service Message (${customerPhone})`,
                            referenceId: messageId || `svc_${Date.now()}`,
                          });
                          postFreeUnitCost = roundCost4(ded?.cost ?? rate);
                        }
                      } catch (postFreeErr: any) {
                        console.error(
                          "Post-1000 Service Billing Error:",
                          postFreeErr?.message || postFreeErr
                        );
                      }
                    }

                    let resolvedMediaUrl: string | null = null;
                    let resolvedMimeType = parsed.mimeType;
                    let resolvedFileName = parsed.fileName;
                    let resolvedFileSize: number | null = null;

                    if (parsed.mediaId) {
                      const accessTokenForMedia =
                        wabaAccount?.accessToken ||
                        process.env.WHATSAPP_ACCESS_TOKEN ||
                        process.env.META_ACCESS_TOKEN ||
                        "";
                      const downloaded = await downloadMetaMediaToLocal({
                        mediaId: parsed.mediaId,
                        accessToken: accessTokenForMedia,
                        fallbackExt:
                          parsed.messageType === "image"
                            ? "jpg"
                            : parsed.messageType === "video"
                            ? "mp4"
                            : parsed.messageType === "audio"
                            ? "ogg"
                            : "bin",
                      });
                      resolvedMediaUrl = normalizeDownloadedMediaUrl(
                        downloaded.url
                      );
                      if (downloaded.mimeType) {
                        resolvedMimeType = downloaded.mimeType;
                      }
                      if (downloaded.url) {
                        const base = downloaded.url
                          .split("?")[0]
                          .split("/")
                          .pop();
                        if (base) {
                          resolvedFileName = base;
                        }
                      }
                      resolvedFileSize = downloaded.fileSize;
                    }

                    if (parsed.messageType === "order" && parsed.orderPayload) {
                      resolvedMimeType = "application/json";
                      resolvedFileName = "catalog-order.json";
                      resolvedFileSize = Buffer.byteLength(
                        JSON.stringify(msgObj.order ?? parsed.orderPayload),
                        "utf8"
                      );
                    }

                    let matchedFlow: any = null;
                    if (parsed.flowReply) {
                      const token = String(parsed.flowReply.flowToken || "");
                      const flowFilters: any[] = [];
                      if (wabaAccount?.wabaId) {
                        flowFilters.push({ wabaId: wabaAccount.wabaId });
                      }
                      if (phoneNumberId) {
                        flowFilters.push({ phoneNumberId });
                      }
                      if (wabaAccount?.userId) {
                        flowFilters.push({ userId: wabaAccount.userId });
                      }

                      const scopedFlows =
                        await prisma.whatsAppFlowRecord.findMany({
                          where:
                            flowFilters.length > 0
                              ? { OR: flowFilters }
                              : undefined,
                          orderBy: { updatedAt: "desc" },
                        });

                      matchedFlow =
                        scopedFlows.find(
                          (f) =>
                            f.metaFlowId &&
                            token &&
                            (token.includes(f.metaFlowId) ||
                              f.metaFlowId.includes(token))
                        ) ||
                        scopedFlows.find(
                          (f) => f.id && token && token.includes(f.id)
                        ) ||
                        scopedFlows.find((f) => f.status === "PUBLISHED") ||
                        scopedFlows[0] ||
                        null;

                      try {
                        const createdResponse =
                          await prisma.whatsAppFlowResponse.create({
                            data: {
                              userId: matchedFlow?.userId || resolvedOwnerId,
                              flowId: matchedFlow?.id || null,
                              metaFlowId: matchedFlow?.metaFlowId || null,
                              wabaId:
                                wabaAccount?.wabaId ||
                                matchedFlow?.wabaId ||
                                null,
                              phoneNumberId:
                                phoneNumberId ||
                                wabaAccount?.phoneNumberId ||
                                null,
                              customerPhone,
                              customerName: contactName,
                              flowToken: parsed.flowReply.flowToken,
                              rawJson: parsed.flowReply.rawJson,
                              parsedData:
                                parsed.flowReply.parsedData !== undefined
                                  ? parsed.flowReply.parsedData
                                  : null,
                              createdAt: timestamp,
                            },
                          });

                        resolvedMediaUrl = `/api/automation/flows/responses/${createdResponse.id}/download`;
                        resolvedMimeType = "application/json";
                        resolvedFileName = "flow-response.json";
                        resolvedFileSize = Buffer.byteLength(
                          parsed.flowReply.rawJson,
                          "utf8"
                        );
                      } catch (flowDbErr: any) {
                        console.error(
                          "WhatsAppFlowResponse Create Error:",
                          flowDbErr.message
                        );
                      }
                    }

                    let session = await prisma.chatSession.findFirst({
                      where: {
                        customerPhone,
                        AND: [
                          {
                            OR: [
                              ...(phoneNumberId ? [{ phoneNumberId }] : []),
                              ...(cleanChannelDigits
                                ? [{ channel: { contains: cleanChannelDigits } }]
                                : []),
                            ],
                          },
                          ...(wabaAccount?.userId
                            ? [
                                {
                                  OR: [
                                    { userId: wabaAccount.userId },
                                    { userId: "admin" },
                                  ],
                                },
                              ]
                            : []),
                        ],
                      },
                    });

                    if (!session) {
                      session = await prisma.chatSession.create({
                        data: {
                          userId: resolvedOwnerId,
                          phoneNumberId:
                            phoneNumberId || wabaAccount?.phoneNumberId || null,
                          wabaId: wabaAccount?.wabaId || null,
                          customerPhone,
                          customerName: contactName,
                          channel: channelNumber,
                          status: "OPEN",
                          isBotActive: true,
                          unreadCount: 1,
                          isOverMonthlyQuota: quotaSummary.isOverFreeQuota,
                          lastMessage: messageText,
                          lastMessageAt: timestamp,
                          lastCustomerMessageAt: timestamp,
                          windowExpiresAt,
                        },
                      });
                    } else {
                      session = await prisma.chatSession.update({
                        where: { id: session.id },
                        data: {
                          userId:
                            wabaAccount?.userId ||
                            session.userId ||
                            resolvedOwnerId,
                          phoneNumberId:
                            phoneNumberId ||
                            session.phoneNumberId ||
                            wabaAccount?.phoneNumberId ||
                            null,
                          wabaId: wabaAccount?.wabaId || session.wabaId || null,
                          customerName: contactName || session.customerName,
                          lastMessage: messageText,
                          lastMessageAt: timestamp,
                          lastCustomerMessageAt: timestamp,
                          windowExpiresAt,
                          unreadCount: { increment: 1 },
                          isOverMonthlyQuota: quotaSummary.isOverFreeQuota,
                          status: "OPEN",
                          isBotActive: true,
                        },
                      });
                    }

                    const inboundCategory = parsed.flowReply
                      ? "FLOW"
                      : parsed.messageType === "order"
                      ? "ORDER"
                      : "SERVICE";

                    await prisma.chatMessage.create({
                      data: {
                        chatSessionId: session.id,
                        direction: "INBOUND",
                        senderType: "CUSTOMER",
                        senderName: contactName || customerPhone,
                        messageBody: messageText,
                        messageType: parsed.messageType,
                        mediaUrl: resolvedMediaUrl,
                        mimeType: resolvedMimeType,
                        fileName: resolvedFileName,
                        fileSize: resolvedFileSize,
                        latitude: parsed.latitude,
                        longitude: parsed.longitude,
                        locationName: parsed.locationName,
                        locationAddress: parsed.locationAddress,
                        messageCategory: inboundCategory,
                        cost: postFreeUnitCost,
                        status: "DELIVERED",
                        wabaMessageId: messageId || null,
                        rawJson:
                          parsed.flowReply?.rawJson ||
                          (parsed.orderPayload
                            ? JSON.stringify(msgObj.order ?? parsed.orderPayload)
                            : null),
                        createdAt: timestamp,
                      },
                    });

                    if (parsed.messageType === "order" && parsed.orderPayload) {
                      try {
                        const orderPayload = parsed.orderPayload;
                        const dbAny = prisma as any;
                        const ownerId = wabaAccount?.userId || resolvedOwnerId;

                        let catalogRecord = orderPayload.catalogId
                          ? await dbAny.catalog.findFirst({
                              where: {
                                metaCatalogId: orderPayload.catalogId,
                                ...(ownerId && ownerId !== "admin"
                                  ? { userId: ownerId }
                                  : {}),
                              },
                            })
                          : null;

                        if (!catalogRecord && wabaAccount?.wabaId) {
                          catalogRecord = await dbAny.catalog.findFirst({
                            where: {
                              wabaId: wabaAccount.wabaId,
                              isConnected: true,
                            },
                            orderBy: { updatedAt: "desc" },
                          });
                        }

                        if (!catalogRecord && ownerId && ownerId !== "admin") {
                          catalogRecord = await dbAny.catalog.create({
                            data: {
                              userId: ownerId,
                              wabaAccountId: wabaAccount?.id || null,
                              wabaId: wabaAccount?.wabaId || channelNumber,
                              phoneNumberId:
                                phoneNumberId ||
                                wabaAccount?.phoneNumberId ||
                                null,
                              businessId: wabaAccount?.businessId || null,
                              channelNumber: 1,
                              metaCatalogId: orderPayload.catalogId || null,
                              syncSource: "WEBHOOK",
                              name: orderPayload.catalogId
                                ? `Catalog_${orderPayload.catalogId}`
                                : "WhatsApp Catalog",
                              currency: orderPayload.currency || "INR",
                              isConnected: true,
                            },
                          });
                        }

                        if (catalogRecord) {
                          const orderData = {
                            catalogId: catalogRecord.id,
                            userId: catalogRecord.userId || ownerId,
                            channelNumber: catalogRecord.channelNumber || 1,
                            phoneNumberId:
                              phoneNumberId ||
                              wabaAccount?.phoneNumberId ||
                              null,
                            orderMessageId: messageId || null,
                            itemsJson: orderPayload.productItems,
                            buyerPhone: customerPhone,
                            buyerName: rawContactName || customerPhone,
                            itemsCount: orderPayload.totalItems || 1,
                            totalAmount: Number(orderPayload.totalAmount || 0),
                            currency: orderPayload.currency || "INR",
                            status: "RECEIVED",
                            notes: orderPayload.text,
                            orderedAt: timestamp,
                          };

                          if (messageId) {
                            await dbAny.catalogOrder.upsert({
                              where: { orderMessageId: messageId },
                              update: {},
                              create: orderData,
                            });
                          } else {
                            await dbAny.catalogOrder.create({
                              data: orderData,
                            });
                          }
                        }
                      } catch (orderErr: any) {
                        console.error(
                          "CatalogOrder Webhook Save Error:",
                          orderErr?.message || orderErr
                        );
                      }
                    }

                    if (
                      session.isBotActive &&
                      (messageText ||
                        parsed.interactiveId ||
                        parsed.flowReply) &&
                      parsed.isInteractiveOrText
                    ) {
                      const accessToken =
                        wabaAccount?.accessToken ||
                        process.env.WHATSAPP_ACCESS_TOKEN ||
                        process.env.META_ACCESS_TOKEN ||
                        "";
                      const targetPhoneId =
                        wabaAccount?.phoneNumberId || phoneNumberId;

                      const runtimeVariables: Record<string, any> = {
                        sender_number: customerPhone,
                        phone: customerPhone,
                        wabaid: wabaAccount?.wabaId || session.wabaId || "",
                        profilename: rawContactName || customerPhone,
                        customer_name: rawContactName || customerPhone,
                        ...(parsed.flowReply?.parsedData &&
                        typeof parsed.flowReply.parsedData === "object" &&
                        !Array.isArray(parsed.flowReply.parsedData)
                          ? parsed.flowReply.parsedData
                          : {}),
                      };

                      try {
                        const dynamicBotRes: any =
                          await executeChatbotIncoming({
                            phoneNumberId: targetPhoneId,
                            wabaId:
                              wabaAccount?.wabaId ||
                              session.wabaId ||
                              undefined,
                            channelNumber,
                            customerPhone,
                            customerName: contactName || undefined,
                            profileName:
                              rawContactName || contactName || undefined,
                            variables: runtimeVariables,
                            text: messageText,
                            interactiveId: parsed.interactiveId,
                            interactiveTitle: parsed.interactiveTitle,
                            flowResponseJson:
                              parsed.flowReply?.parsedData || null,
                            location:
                              parsed.latitude !== null &&
                              parsed.longitude !== null
                                ? {
                                    latitude: parsed.latitude,
                                    longitude: parsed.longitude,
                                    address:
                                      parsed.locationAddress ||
                                      parsed.locationName ||
                                      undefined,
                                  }
                                : null,
                            mediaUrl: resolvedMediaUrl || undefined,
                            mediaType: parsed.messageType,
                          });

                        if (dynamicBotRes?.status === "PAUSED_HANDOVER") {
                          await prisma.chatSession.update({
                            where: { id: session.id },
                            data: { isBotActive: false },
                          });
                        }

                        const waitingForAnswer =
                          dynamicBotRes?.status === "WAITING_INPUT" ||
                          dynamicBotRes?.status === "WAITING_FOR_INPUT" ||
                          dynamicBotRes?.waitingForInput === true;

                        const flowHandledStrictly =
                          Boolean(dynamicBotRes?.handled) ||
                          waitingForAnswer ||
                          dynamicBotRes?.status === "PAUSED_HANDOVER";

                        if (flowHandledStrictly) {
                          const nowDt = new Date();
                          await markSessionReverted(session.id, nowDt);
                          await logBotOutboundToChatAndCampaign({
                            sessionId: session.id,
                            userId: session.userId || resolvedOwnerId,
                            channelNumber,
                            customerPhone,
                            senderType: "BOT",
                            botRes: dynamicBotRes,
                            atDate: nowDt,
                          });
                        } else if (accessToken) {
                          const autoRes: any = await processAutomationWebhook({
                            phoneNumberId: targetPhoneId,
                            customerPhone,
                            incomingText: messageText,
                            accessToken,
                          });

                          if (autoRes?.matched || autoRes?.handled) {
                            const nowDt = new Date();
                            await markSessionReverted(session.id, nowDt);
                            await logBotOutboundToChatAndCampaign({
                              sessionId: session.id,
                              userId: session.userId || resolvedOwnerId,
                              channelNumber,
                              customerPhone,
                              senderType: "AUTOMATION",
                              botRes: autoRes,
                              atDate: nowDt,
                            });
                          } else {
                            const aiRes: any = await handleAiLiveChatReply({
                              sessionId: session.id,
                              userId: session.userId || resolvedOwnerId,
                              phoneNumberId: targetPhoneId,
                              wabaId: wabaAccount?.wabaId || session.wabaId,
                              accessToken,
                              customerPhone,
                              incomingText: messageText,
                            });
                            if (aiRes?.replied || aiRes?.sent || aiRes?.handled) {
                              const nowDt = new Date();
                              await markSessionReverted(session.id, nowDt);
                              await logBotOutboundToChatAndCampaign({
                                sessionId: session.id,
                                userId: session.userId || resolvedOwnerId,
                                channelNumber,
                                customerPhone,
                                senderType: "AI",
                                botRes: aiRes,
                                atDate: nowDt,
                              });
                            }
                          }
                        }
                      } catch (botExecErr: any) {
                        console.error(
                          "BOT ENGINE EXECUTION ERROR ->",
                          botExecErr?.message || botExecErr
                        );
                      }
                    }
                  } catch (chatErr: any) {
                    console.error(
                      `Live Chat / Automation Webhook Error:`,
                      chatErr.message
                    );
                  }
                }
              }
            }

            if (Array.isArray(value.statuses)) {
              const matchedWaba = await findWabaByChannel({
                phoneNumberId,
                channelNumber,
              });

              for (const statusObj of value.statuses) {
                const messageId = statusObj.id?.trim();
                const recipientId = statusObj.recipient_id?.trim();
                const status = normalizeStatus(statusObj.status);
                const timestamp = statusObj.timestamp
                  ? new Date(Number(statusObj.timestamp) * 1000)
                  : new Date();

                if (!messageId && !recipientId) continue;

                const serializedErr =
                  status === "FAILED"
                    ? serializeMetaError(statusObj.errors?.[0])
                    : "N/A";

                try {
                  let existingChatMsg: any = null;
                  if (messageId) {
                    existingChatMsg = await prisma.chatMessage.findFirst({
                      where: { wabaMessageId: messageId },
                      orderBy: { createdAt: "desc" },
                    });

                    if (
                      existingChatMsg &&
                      shouldAdvanceStatus(existingChatMsg.status, status)
                    ) {
                      const chatUpdateData: any = { status };
                      if (status === "DELIVERED") {
                        chatUpdateData.deliveredAt =
                          existingChatMsg.deliveredAt || timestamp;
                      }
                      if (status === "READ") {
                        chatUpdateData.deliveredAt =
                          existingChatMsg.deliveredAt || timestamp;
                        chatUpdateData.readAt = timestamp;
                      }
                      await prisma.chatMessage.update({
                        where: { id: existingChatMsg.id },
                        data: chatUpdateData,
                      });

                      if (
                        String(existingChatMsg.direction || "").toUpperCase() ===
                          "OUTBOUND" &&
                        existingChatMsg.chatSessionId &&
                        (status === "SENT" ||
                          status === "DELIVERED" ||
                          status === "READ")
                      ) {
                        await markSessionReverted(
                          existingChatMsg.chatSessionId,
                          timestamp
                        );
                      }
                    }
                  }

                  const cleanWebhook = recipientId
                    ? recipientId.replace(/\D/g, "").slice(-10)
                    : "";
                  let matchedLogs: any[] = [];

                  if (messageId) {
                    const byWamid = await prisma.campaignLog.findMany({
                      where: { messageId },
                      orderBy: { createdAt: "desc" },
                    });
                    if (byWamid.length > 0) {
                      matchedLogs = byWamid;
                    }
                  }

                  if (matchedLogs.length === 0 && cleanWebhook.length >= 10) {
                    const recentLogs = await prisma.campaignLog.findMany({
                      where: {
                        status: { not: "READ" },
                        ...(matchedWaba?.userId
                          ? { userId: matchedWaba.userId }
                          : {}),
                      },
                      orderBy: { createdAt: "desc" },
                      take: 300,
                    });

                    const latestPhoneMatch = recentLogs.find((log) => {
                      const cleanDb = log.recipient
                        ? log.recipient.replace(/\D/g, "").slice(-10)
                        : "";
                      return cleanDb === cleanWebhook;
                    });

                    if (latestPhoneMatch) {
                      matchedLogs = [latestPhoneMatch];
                    }
                  }

                  if (matchedLogs.length > 0) {
                    for (const log of matchedLogs) {
                      if (!shouldAdvanceStatus(log.status, status)) {
                        continue;
                      }

                      const prevCost = roundCost4(log.cost);
                      const ownerId =
                        log.userId || matchedWaba?.userId || "admin";
                      let nextCost = prevCost;

                      if (
                        (status === "DELIVERED" || status === "READ") &&
                        prevCost <= 0
                      ) {
                        try {
                          const resolvedCategory =
                            existingChatMsg?.messageCategory ||
                            (await resolveScopedTemplateCategory({
                              templateName: log.templateName,
                              campaignName: log.campaignName,
                              userId: ownerId,
                            }));

                          if (ownerId !== "admin") {
                            const ded = await deductMessageBalance({
                              userId: ownerId,
                              category: resolvedCategory,
                              units: 1,
                              phoneNumberId: phoneNumberId || null,
                              description: `Delivered (${status}) - ${log.campaignName} (${log.recipient})`,
                              referenceId: log.id,
                            });
                            nextCost = roundCost4(ded?.cost ?? prevCost);
                          } else {
                            nextCost = await resolveUserRateForLog({
                              userId: ownerId,
                              category: resolvedCategory,
                            });
                          }
                        } catch (billErr: any) {
                          console.error(
                            `Billing Deduction Error for log ${log.id}:`,
                            billErr.message
                          );
                        }
                      }

                      if (status === "FAILED" && prevCost > 0) {
                        try {
                          if (ownerId !== "admin") {
                            await refundMessageBalance({
                              userId: ownerId,
                              amount: prevCost,
                              description: `Failed Delivery Refund - ${log.campaignName} (${log.recipient})`,
                              referenceId: log.id,
                            });
                          }
                          nextCost = 0;
                        } catch (refErr: any) {
                          console.error(
                            `Billing Refund Error for log ${log.id}:`,
                            refErr.message
                          );
                        }
                      }

                      const updateData: any = {
                        userId: ownerId,
                        status,
                        cost: nextCost,
                      };
                      if (messageId) updateData.messageId = messageId;
                      if (status === "DELIVERED") {
                        updateData.deliveredAt = log.deliveredAt || timestamp;
                      }
                      if (status === "READ") {
                        updateData.deliveredAt = log.deliveredAt || timestamp;
                        updateData.readAt = timestamp;
                        updateData.status = "READ";
                      }
                      if (status === "FAILED") {
                        updateData.errorDetails = serializedErr;
                      }

                      await prisma.campaignLog.update({
                        where: { id: log.id },
                        data: updateData,
                      });
                    }
                  } else if (messageId) {
                    const fallbackOwnerId = matchedWaba?.userId || "admin";
                    const inferredCategory =
                      existingChatMsg?.messageCategory ||
                      (existingChatMsg?.messageType === "flow_response"
                        ? "FLOW"
                        : existingChatMsg?.senderType === "BOT"
                        ? "CHATBOT"
                        : "SERVICE");

                    const campaignLabel =
                      inferredCategory === "FLOW"
                        ? "WhatsApp_Flow_Report"
                        : inferredCategory === "CHATBOT"
                        ? "Chatbot_Auto_Reply"
                        : "Direct_Service_Report";

                    const fallbackCost =
                      status === "DELIVERED" || status === "READ"
                        ? await resolveUserRateForLog({
                            userId: fallbackOwnerId,
                            category: inferredCategory,
                          })
                        : 0;

                    await prisma.campaignLog.create({
                      data: {
                        userId: fallbackOwnerId,
                        campaignName: campaignLabel,
                        templateName:
                          existingChatMsg?.messageType || "Direct_Message",
                        channel: channelNumber,
                        recipient: recipientId || "Unknown",
                        status,
                        messageId,
                        cost: fallbackCost,
                        sentAt: timestamp,
                        deliveredAt:
                          status === "DELIVERED" || status === "READ"
                            ? timestamp
                            : null,
                        readAt: status === "READ" ? timestamp : null,
                        errorDetails: serializedErr,
                      },
                    });
                  }
                } catch (dbErr: any) {
                  console.error(`Webhook Status DB Error:`, dbErr.message);
                }
              }
            }
          }
        }
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error("Webhook Fatal Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Webhook error" },
      { status: 200 }
    );
  }
}