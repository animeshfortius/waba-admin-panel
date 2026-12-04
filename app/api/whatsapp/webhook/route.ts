import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { processAutomationWebhook } from "@/lib/automationEngine";
import { handleAiLiveChatReply } from "@/lib/aiChatAutoReply";
import {
  deductMessageBalance,
  refundMessageBalance,
} from "@/lib/billingDeduction";
import {
  downloadMetaMediaToLocal,
  recordInboundServiceMessage,
  WINDOW_DURATION_MS,
} from "@/lib/liveChatService";

function serializeMetaError(firstErr: any) {
  if (!firstErr) return "Message delivery failed by Meta";
  return JSON.stringify({
    code: firstErr.code || "",
    title: firstErr.title || "",
    message: firstErr.message || "",
    details: firstErr.error_data?.details || "",
  });
}

function parseInboundPayload(msgObj: any) {
  const type = String(msgObj?.type || "text").toLowerCase();

  if (type === "text") {
    return {
      messageType: "text",
      messageBody: msgObj.text?.body || "",
      mediaId: undefined,
      mimeType: null as string | null,
      fileName: null as string | null,
      latitude: null as number | null,
      longitude: null as number | null,
      locationName: null as string | null,
      locationAddress: null as string | null,
      isInteractiveOrText: Boolean(msgObj.text?.body),
    };
  }

  if (type === "image") {
    return {
      messageType: "image",
      messageBody: msgObj.image?.caption || "[Image]",
      mediaId: msgObj.image?.id as string | undefined,
      mimeType: (msgObj.image?.mime_type as string) || "image/jpeg",
      fileName: `image_${Date.now()}.jpg`,
      latitude: null,
      longitude: null,
      locationName: null,
      locationAddress: null,
      isInteractiveOrText: false,
    };
  }

  if (type === "video") {
    return {
      messageType: "video",
      messageBody: msgObj.video?.caption || "[Video]",
      mediaId: msgObj.video?.id as string | undefined,
      mimeType: (msgObj.video?.mime_type as string) || "video/mp4",
      fileName: `video_${Date.now()}.mp4`,
      latitude: null,
      longitude: null,
      locationName: null,
      locationAddress: null,
      isInteractiveOrText: false,
    };
  }

  if (type === "document") {
    return {
      messageType: "document",
      messageBody:
        msgObj.document?.caption ||
        msgObj.document?.filename ||
        "[Document]",
      mediaId: msgObj.document?.id as string | undefined,
      mimeType:
        (msgObj.document?.mime_type as string) || "application/octet-stream",
      fileName:
        (msgObj.document?.filename as string) || `document_${Date.now()}`,
      latitude: null,
      longitude: null,
      locationName: null,
      locationAddress: null,
      isInteractiveOrText: false,
    };
  }

  if (type === "audio") {
    return {
      messageType: "audio",
      messageBody: "[Audio]",
      mediaId: msgObj.audio?.id as string | undefined,
      mimeType: (msgObj.audio?.mime_type as string) || "audio/ogg",
      fileName: `audio_${Date.now()}.ogg`,
      latitude: null,
      longitude: null,
      locationName: null,
      locationAddress: null,
      isInteractiveOrText: false,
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
          : `Location: ${lat ?? ""}, ${lng ?? ""}`,
      mediaId: undefined,
      mimeType: null,
      fileName: null,
      latitude: Number.isFinite(lat) ? lat : null,
      longitude: Number.isFinite(lng) ? lng : null,
      locationName: locName,
      locationAddress: loc.address || null,
      isInteractiveOrText: false,
    };
  }

  const interactiveText =
    msgObj.button?.text ||
    msgObj.interactive?.button_reply?.title ||
    msgObj.interactive?.button_reply?.id ||
    msgObj.interactive?.list_reply?.title ||
    msgObj.interactive?.list_reply?.id ||
    "[Media / Interactive Message]";

  return {
    messageType: msgObj.type || "text",
    messageBody: interactiveText,
    mediaId: undefined,
    mimeType: null,
    fileName: null,
    latitude: null,
    longitude: null,
    locationName: null,
    locationAddress: null,
    isInteractiveOrText: interactiveText !== "[Media / Interactive Message]",
  };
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
  } catch (error) {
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
            const value = change.value;
            const metadata = value.metadata;
            const phoneNumberId = metadata?.phone_number_id || "";
            const channelNumber =
              metadata?.display_phone_number || phoneNumberId || "Unknown";

            // 1. HANDLE INCOMING MESSAGES FOR LIVE AGENT CHAT + AUTOMATION ENGINE + AI CHAT
            if (value.messages) {
              for (const msgObj of value.messages) {
                const customerPhone = msgObj.from?.trim();
                const messageId = msgObj.id?.trim();
                const timestamp = msgObj.timestamp
                  ? new Date(Number(msgObj.timestamp) * 1000)
                  : new Date();

                const parsed = parseInboundPayload(msgObj);
                const messageText = parsed.messageBody;
                const contactName =
                  value.contacts?.[0]?.profile?.name || null;

                if (customerPhone) {
                  try {
                    const cleanChannelDigits = channelNumber
                      .replace(/\D/g, "")
                      .slice(-10);

                    const wabaAccount = await prisma.wabaAccount.findFirst({
                      where: {
                        OR: [
                          ...(phoneNumberId ? [{ phoneNumberId }] : []),
                          ...(cleanChannelDigits
                            ? [
                                {
                                  displayPhone: {
                                    contains: cleanChannelDigits,
                                  },
                                },
                              ]
                            : []),
                        ],
                      },
                    });

                    const resolvedOwnerId = wabaAccount?.userId || "admin";
                    const windowExpiresAt = new Date(
                      timestamp.getTime() + WINDOW_DURATION_MS
                    );

                    const quotaState = await recordInboundServiceMessage({
                      userId: resolvedOwnerId,
                      wabaId: wabaAccount?.wabaId || null,
                      phoneNumberId:
                        phoneNumberId || wabaAccount?.phoneNumberId || null,
                    });

                    let localMediaUrl: string | null = null;
                    let resolvedMimeType = parsed.mimeType;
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
                      localMediaUrl = downloaded.url;
                      if (downloaded.mimeType) {
                        resolvedMimeType = downloaded.mimeType;
                      }
                      resolvedFileSize = downloaded.fileSize;
                    }

                    let session = await prisma.chatSession.findFirst({
                      where: {
                        customerPhone,
                        channel: { contains: cleanChannelDigits },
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
                          isOverMonthlyQuota: quotaState.isOverMonthlyQuota,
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
                          userId: session.userId || resolvedOwnerId,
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
                          isOverMonthlyQuota: quotaState.isOverMonthlyQuota,
                          status: "OPEN",
                        },
                      });
                    }

                    await prisma.chatMessage.create({
                      data: {
                        chatSessionId: session.id,
                        direction: "INBOUND",
                        senderType: "CUSTOMER",
                        senderName: contactName || customerPhone,
                        messageBody: messageText,
                        messageType: parsed.messageType,
                        mediaUrl: localMediaUrl,
                        mimeType: resolvedMimeType,
                        fileName: parsed.fileName,
                        fileSize: resolvedFileSize,
                        latitude: parsed.latitude,
                        longitude: parsed.longitude,
                        locationName: parsed.locationName,
                        locationAddress: parsed.locationAddress,
                        messageCategory: "SERVICE",
                        cost: 0,
                        status: "DELIVERED",
                        wabaMessageId: messageId || null,
                        createdAt: timestamp,
                      },
                    });

                    console.log(
                      `LIVE CHAT INBOUND -> From: ${customerPhone} | Type: ${parsed.messageType} | Msg: ${messageText}`
                    );

                    if (
                      session.isBotActive &&
                      messageText &&
                      parsed.isInteractiveOrText
                    ) {
                      const accessToken =
                        wabaAccount?.accessToken ||
                        process.env.WHATSAPP_ACCESS_TOKEN ||
                        process.env.META_ACCESS_TOKEN ||
                        "";
                      const targetPhoneId =
                        wabaAccount?.phoneNumberId || phoneNumberId;

                      if (accessToken) {
                        const autoRes: any = await processAutomationWebhook({
                          phoneNumberId: targetPhoneId,
                          customerPhone,
                          incomingText: messageText,
                          accessToken,
                        });

                        if (!autoRes?.matched && !autoRes?.handled) {
                          await handleAiLiveChatReply({
                            sessionId: session.id,
                            userId: session.userId || resolvedOwnerId,
                            phoneNumberId: targetPhoneId,
                            wabaId: wabaAccount?.wabaId || session.wabaId,
                            accessToken,
                            customerPhone,
                            incomingText: messageText,
                          });
                        }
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

            // 2. HANDLE MESSAGE STATUS UPDATES + BILLING / REFUND
            if (value.statuses) {
              for (const statusObj of value.statuses) {
                const messageId = statusObj.id?.trim();
                const recipientId = statusObj.recipient_id?.trim();
                const rawStatus = statusObj.status?.toUpperCase();
                const timestamp = statusObj.timestamp
                  ? new Date(Number(statusObj.timestamp) * 1000)
                  : new Date();

                if (!messageId && !recipientId) continue;

                let status = rawStatus;
                if (rawStatus === "DELIVERED") status = "DELIVERED";
                if (rawStatus === "READ") status = "READ";
                if (rawStatus === "FAILED") status = "FAILED";

                const serializedErr =
                  status === "FAILED"
                    ? serializeMetaError(statusObj.errors?.[0])
                    : "N/A";

                try {
                  if (messageId) {
                    await prisma.chatMessage.updateMany({
                      where: { wabaMessageId: messageId },
                      data: {
                        status,
                        ...(status === "FAILED"
                          ? { errorReason: serializedErr }
                          : {}),
                      },
                    });
                  }

                  const cleanWebhook = recipientId
                    ? recipientId.replace(/\D/g, "").slice(-10)
                    : "";
                  let matchedLogs: any[] = [];

                  if (messageId) {
                    const byWamid = await prisma.campaignLog.findMany({
                      where: { messageId: messageId },
                      orderBy: { createdAt: "desc" },
                    });
                    if (byWamid.length > 0) {
                      matchedLogs = byWamid;
                    }
                  }

                  if (matchedLogs.length === 0 && cleanWebhook.length >= 10) {
                    const recentLogs = await prisma.campaignLog.findMany({
                      where: { status: { not: "READ" } },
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
                      const prevCost = Number(log.cost || 0);
                      const wasDeliveredBefore = Boolean(log.deliveredAt);
                      let nextCost = prevCost;

                      if (
                        (status === "DELIVERED" || status === "READ") &&
                        !wasDeliveredBefore &&
                        prevCost <= 0 &&
                        log.userId &&
                        log.userId !== "admin"
                      ) {
                        try {
                          const tpl = log.templateName
                            ? await prisma.whatsAppTemplate.findFirst({
                                where: { name: log.templateName },
                                select: { category: true },
                              })
                            : null;

                          const ded = await deductMessageBalance({
                            userId: log.userId,
                            category: tpl?.category || "MARKETING",
                            units: 1,
                            description: `Delivered (${status}) - ${log.campaignName} (${log.recipient})`,
                            referenceId: log.id,
                          });
                          nextCost = ded.cost;
                        } catch (billErr: any) {
                          console.error(
                            `Billing Deduction Error for log ${log.id}:`,
                            billErr.message
                          );
                        }
                      }

                      if (
                        status === "FAILED" &&
                        prevCost > 0 &&
                        log.userId &&
                        log.userId !== "admin"
                      ) {
                        try {
                          await refundMessageBalance({
                            userId: log.userId,
                            amount: prevCost,
                            description: `Failed Delivery Refund - ${log.campaignName} (${log.recipient})`,
                            referenceId: log.id,
                          });
                          nextCost = 0;
                        } catch (refErr: any) {
                          console.error(
                            `Billing Refund Error for log ${log.id}:`,
                            refErr.message
                          );
                        }
                      }

                      const updateData: any = {
                        status,
                        cost: nextCost,
                      };
                      if (messageId) updateData.messageId = messageId;
                      if (status === "DELIVERED")
                        updateData.deliveredAt = timestamp;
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

                    console.log(
                      `STATUS UPDATE -> Phone: ${cleanWebhook} | Updated ${matchedLogs.length} rows to ${status}`
                    );
                  } else {
                    await prisma.campaignLog.create({
                      data: {
                        userId: "admin",
                        campaignName: "Direct_Chat_Campaign",
                        templateName: "Direct_Message",
                        channel: channelNumber,
                        recipient: recipientId || "Unknown",
                        status: status,
                        messageId: messageId || null,
                        cost: 0,
                        sentAt: timestamp,
                        deliveredAt:
                          status === "DELIVERED" || status === "READ"
                            ? timestamp
                            : null,
                        readAt: status === "READ" ? timestamp : null,
                        errorDetails: serializedErr,
                      },
                    });
                    console.log(
                      `FALLBACK CREATED -> Recipient: ${recipientId} | Status: ${status}`
                    );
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
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}