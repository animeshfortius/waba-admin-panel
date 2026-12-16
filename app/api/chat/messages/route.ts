import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";
import {
  computeWindowState,
  consumeServiceReplyQuota,
} from "@/lib/liveChatService";

function normalizeId(val?: string | null): string {
  return String(val || "")
    .replace(/^WABA_/i, "")
    .trim();
}

function buildGoogleMapsUrl(
  lat?: number | null,
  lng?: number | null,
  name?: string | null,
  address?: string | null,
  body?: string | null
): string | null {
  if (
    lat !== null &&
    lat !== undefined &&
    lng !== null &&
    lng !== undefined &&
    !Number.isNaN(Number(lat)) &&
    !Number.isNaN(Number(lng))
  ) {
    return `https://www.google.com/maps?q=${encodeURIComponent(
      String(lat)
    )},${encodeURIComponent(String(lng))}`;
  }

  const combined = `${body || ""} ${name || ""} ${address || ""}`;
  const coordMatch = combined.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (coordMatch?.[1] && coordMatch?.[2]) {
    return `https://www.google.com/maps?q=${encodeURIComponent(
      coordMatch[1]
    )},${encodeURIComponent(coordMatch[2])}`;
  }

  const queryText = String(address || name || "").trim();
  if (queryText) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      queryText
    )}`;
  }

  return null;
}

function extractFileNameFromText(text?: string | null): string | null {
  if (!text) return null;
  const tagMatch = String(text).match(
    /\[(?:IMAGE|VIDEO|AUDIO|DOCUMENT):\s*([^\]]+)\]/i
  );
  if (tagMatch?.[1]) return tagMatch[1].trim();

  const fileMatch = String(text).match(
    /([A-Za-z0-9._-]+\.(?:png|jpe?g|gif|webp|bmp|svg|mp4|webm|mov|avi|mkv|mp3|ogg|wav|m4a|aac|pdf|doc|docx|xls|xlsx|csv|txt|zip))/i
  );
  if (fileMatch?.[1]) return fileMatch[1].trim();

  return null;
}

function formatMessageRecord(m: any) {
  const resolvedFileName =
    m.fileName || extractFileNameFromText(m.messageBody) || null;
  const resolvedMediaUrl =
    m.mediaUrl ||
    m.fileUrl ||
    (resolvedFileName
      ? `/uploads/live-chat/${encodeURIComponent(resolvedFileName)}`
      : null);

  const locationUrl = buildGoogleMapsUrl(
    m.latitude,
    m.longitude,
    m.locationName,
    m.locationAddress,
    m.messageBody
  );

  return {
    ...m,
    mediaUrl: resolvedMediaUrl,
    fileUrl: resolvedMediaUrl,
    url: resolvedMediaUrl,
    attachmentUrl: resolvedMediaUrl,
    fileName: resolvedFileName,
    locationUrl,
    googleMapsUrl: locationUrl,
  };
}

export async function GET(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const sessionId = String(searchParams.get("sessionId") || "").trim();

    if (!sessionId) {
      return NextResponse.json(
        { success: false, error: "Session ID required" },
        { status: 400 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const session = await prisma.chatSession.findFirst({
      where: {
        id: sessionId,
        ...ownerWhere,
      },
    });

    if (!session) {
      return NextResponse.json(
        { success: false, error: "Session not found or access denied" },
        { status: 404 }
      );
    }

    if (session.unreadCount > 0) {
      await prisma.chatSession.update({
        where: { id: session.id },
        data: { unreadCount: 0 },
      });
    }

    const rawMessages = await prisma.chatMessage.findMany({
      where: { chatSessionId: session.id },
      orderBy: { createdAt: "asc" },
    });

    const messages = rawMessages.map(formatMessageRecord);

    const notes = await prisma.chatNote.findMany({
      where: { chatSessionId: session.id },
      orderBy: { createdAt: "desc" },
    });

    const lastInbound = [...rawMessages]
      .reverse()
      .find(
        (m: any) =>
          String(m.direction || "").toUpperCase() === "INBOUND" ||
          String(m.senderType || "").toUpperCase() === "CUSTOMER"
      );

    const targetPhoneId =
      String(
        (lastInbound as any)?.phoneNumberId ||
          (session as any)?.phoneNumberId ||
          ""
      ).trim() || null;

    const targetWabaId =
      normalizeId(
        (lastInbound as any)?.wabaId || (session as any)?.wabaId || ""
      ) || null;

    const sessionOwnerWhere = session.userId
      ? { userId: session.userId }
      : ownerWhere;

    const matchingAccounts = await prisma.wabaAccount.findMany({
      where: sessionOwnerWhere,
      select: {
        wabaId: true,
        phoneNumberId: true,
      },
    });

    const resolvedWabaIds = Array.from(
      new Set(
        matchingAccounts
          .filter((acc) => {
            if (targetPhoneId && acc.phoneNumberId) {
              return String(acc.phoneNumberId).trim() === targetPhoneId;
            }
            if (targetWabaId && acc.wabaId) {
              return normalizeId(acc.wabaId) === targetWabaId;
            }
            return true;
          })
          .flatMap((acc) => {
            const raw = String(acc.wabaId || "").trim();
            const stripped = normalizeId(raw);
            return [raw, stripped].filter(Boolean);
          })
      )
    );

    const approvedTemplates = await prisma.whatsAppTemplate.findMany({
      where: {
        status: "APPROVED",
        ...(session.userId ? { userId: session.userId } : {}),
        ...(resolvedWabaIds.length > 0
          ? { wabaId: { in: resolvedWabaIds } }
          : {}),
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        language: true,
        category: true,
        wabaId: true,
        bodyText: true,
        headerType: true,
        headerText: true,
        footerText: true,
      },
    });

    const win = computeWindowState(
      session.lastCustomerMessageAt || session.lastMessageAt
    );

    return NextResponse.json({
      success: true,
      session,
      messages,
      notes,
      approvedTemplates,
      windowState: {
        isWindowOpen: win.isWindowOpen,
        remainingMs: win.remainingMs,
        windowExpiresAt: win.windowExpiresAt || session.windowExpiresAt,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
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

    const formData = await req.formData();
    const sessionId = String(formData.get("sessionId") || "").trim();
    const messageBody = (formData.get("messageBody") as string) || "";
    const agentName = (formData.get("agentName") as string) || "Admin Agent";
    const messageType = String(
      formData.get("messageType") || "text"
    ).toLowerCase();
    const templateLanguage = (formData.get("templateLanguage") as string) || "";
    const mediaFile = formData.get("mediaFile") as File | null;

    let templateVars: string[] = [];
    const rawVars = formData.get("templateVars");
    if (typeof rawVars === "string" && rawVars.trim()) {
      try {
        const parsed = JSON.parse(rawVars);
        if (Array.isArray(parsed)) templateVars = parsed.map((v) => String(v));
      } catch {
        templateVars = rawVars
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean);
      }
    }

    const latitudeRaw = formData.get("latitude");
    const longitudeRaw = formData.get("longitude");
    const locationName = formData.get("locationName")
      ? String(formData.get("locationName")).trim()
      : null;
    const locationAddress = formData.get("locationAddress")
      ? String(formData.get("locationAddress")).trim()
      : null;

    if (!sessionId) {
      return NextResponse.json(
        { success: false, error: "Session ID required" },
        { status: 400 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const session = await prisma.chatSession.findFirst({
      where: {
        id: sessionId,
        ...ownerWhere,
      },
    });

    if (!session) {
      return NextResponse.json(
        { success: false, error: "Session not found or access denied" },
        { status: 404 }
      );
    }

    const win = computeWindowState(
      session.lastCustomerMessageAt || session.lastMessageAt
    );
    if (messageType !== "template" && !win.isWindowOpen) {
      return NextResponse.json(
        {
          success: false,
          code: "WINDOW_EXPIRED",
          error:
            "24-hour customer service window expired. Please send a Meta Approved Template.",
        },
        { status: 400 }
      );
    }

    const sessionOwnerWhere = session.userId
      ? { userId: session.userId }
      : ownerWhere;

    let wabaAccount = null;
    if (session.channel) {
      const rawChannel = String(session.channel).trim();
      const cleanChannel = rawChannel.replace(/\D/g, "");
      wabaAccount = await prisma.wabaAccount.findFirst({
        where: {
          ...sessionOwnerWhere,
          OR: [
            { phoneNumberId: rawChannel },
            { phoneNumberId: `PHONE_${rawChannel}` },
            { wabaId: rawChannel },
            { displayPhone: rawChannel },
            ...(cleanChannel.length >= 10
              ? [
                  {
                    displayPhone: {
                      contains: cleanChannel.slice(-10),
                    },
                  },
                ]
              : []),
          ],
        },
      });
    }

    if (!wabaAccount) {
      wabaAccount =
        (await prisma.wabaAccount.findFirst({
          where: { ...sessionOwnerWhere, isDefault: true },
        })) ||
        (await prisma.wabaAccount.findFirst({
          where: sessionOwnerWhere,
        }));
    }

    const resolvedToken = String(wabaAccount?.accessToken || "").trim();

    if (!wabaAccount || !resolvedToken || !wabaAccount.phoneNumberId) {
      return NextResponse.json(
        {
          success: false,
          error:
            "WABA Phone Number ID or Access Token not found in your account scope.",
        },
        { status: 404 }
      );
    }

    const ownerUserId = session.userId || wabaAccount.userId || tenant.userId;
    const cleanPhoneId = wabaAccount.phoneNumberId.replace("PHONE_", "").trim();
    const channelNumber =
      wabaAccount.displayPhone || session.channel || wabaAccount.wabaId;
    const recipientPhone = String(session.customerPhone || "").replace(
      /\D/g,
      ""
    );

    if (!recipientPhone) {
      return NextResponse.json(
        { success: false, error: "Recipient phone number missing on session" },
        { status: 400 }
      );
    }

    let wabaMessageId: string | null = null;
    let displayBody = messageBody;
    let finalMsgType = messageType;
    let savedMediaUrl: string | null = null;
    let savedMimeType: string | null = null;
    let savedFileName: string | null = null;
    let savedFileSize: number | null = null;
    let savedLat: number | null = null;
    let savedLng: number | null = null;
    let metaErrorMessage: string | null = null;
    let resolvedTemplateName = "Direct_Chat";
    let resolvedCategory = "SERVICE";

    try {
      let metaPayload: any = null;
      const version = process.env.META_API_VERSION || "v21.0";

      if (mediaFile && mediaFile.size > 0) {
        const metaUploadForm = new FormData();
        metaUploadForm.append("messaging_product", "whatsapp");
        metaUploadForm.append("file", mediaFile, mediaFile.name);

        const uploadRes = await fetch(
          `https://graph.facebook.com/${version}/${cleanPhoneId}/media`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${resolvedToken}` },
            body: metaUploadForm,
          }
        );
        const uploadData = await uploadRes.json();

        if (!uploadRes.ok || !uploadData.id) {
          return NextResponse.json(
            {
              success: false,
              error:
                uploadData.error?.message ||
                "Failed to upload media to Meta WhatsApp API",
            },
            { status: 400 }
          );
        }

        const mime = mediaFile.type || "application/octet-stream";
        const isImage = mime.startsWith("image/");
        const isVideo = mime.startsWith("video/");
        const isAudio = mime.startsWith("audio/");
        const waMediaType = isImage
          ? "image"
          : isVideo
          ? "video"
          : isAudio
          ? "audio"
          : "document";
        finalMsgType = waMediaType;
        savedMimeType = mime;
        savedFileName = mediaFile.name;
        savedFileSize = mediaFile.size;

        try {
          const buf = Buffer.from(await mediaFile.arrayBuffer());
          const extFromName =
            path.extname(mediaFile.name).replace(".", "") || "bin";
          const uploadDir = path.join(
            process.cwd(),
            "public",
            "uploads",
            "live-chat"
          );
          fs.mkdirSync(uploadDir, { recursive: true });
          const localName = `${Date.now()}_${uploadData.id}.${extFromName}`;
          fs.writeFileSync(path.join(uploadDir, localName), buf);
          savedMediaUrl = `/uploads/live-chat/${localName}`;
        } catch {
          savedMediaUrl = `https://graph.facebook.com/${version}/${uploadData.id}`;
        }

        metaPayload = {
          messaging_product: "whatsapp",
          to: recipientPhone,
          type: waMediaType,
          [waMediaType]: {
            id: uploadData.id,
            ...(messageBody.trim() && waMediaType !== "audio"
              ? { caption: messageBody.trim() }
              : {}),
            ...(waMediaType === "document" ? { filename: mediaFile.name } : {}),
          },
        };

        displayBody =
          messageBody.trim() ||
          `[${waMediaType.toUpperCase()}: ${mediaFile.name}]`;
      } else if (messageType === "location") {
        const lat = latitudeRaw !== null ? Number(latitudeRaw) : NaN;
        const lng = longitudeRaw !== null ? Number(longitudeRaw) : NaN;
        if (Number.isNaN(lat) || Number.isNaN(lng)) {
          return NextResponse.json(
            {
              success: false,
              error: "Valid latitude and longitude are required",
            },
            { status: 400 }
          );
        }
        savedLat = lat;
        savedLng = lng;
        finalMsgType = "location";
        metaPayload = {
          messaging_product: "whatsapp",
          to: recipientPhone,
          type: "location",
          location: {
            latitude: lat,
            longitude: lng,
            ...(locationName ? { name: locationName } : {}),
            ...(locationAddress ? { address: locationAddress } : {}),
          },
        };
        displayBody =
          messageBody.trim() || locationName || `Location: ${lat}, ${lng}`;
      } else if (messageType === "template") {
        resolvedTemplateName = messageBody.trim();
        const dbTemplate =
          (await prisma.whatsAppTemplate.findFirst({
            where: {
              name: resolvedTemplateName,
              ...sessionOwnerWhere,
              OR: [{ wabaId: wabaAccount.wabaId }, { wabaId: cleanPhoneId }],
            },
          })) ||
          (await prisma.whatsAppTemplate.findFirst({
            where: {
              name: resolvedTemplateName,
              ...sessionOwnerWhere,
            },
          }));

        if (dbTemplate?.category) {
          resolvedCategory = dbTemplate.category.toUpperCase();
        }

        const resolvedLang =
          templateLanguage || dbTemplate?.language || "en_US";
        const components: any[] = [];
        if (templateVars.length > 0) {
          components.push({
            type: "body",
            parameters: templateVars.map((text) => ({
              type: "text",
              text,
            })),
          });
        }

        metaPayload = {
          messaging_product: "whatsapp",
          to: recipientPhone,
          type: "template",
          template: {
            name: resolvedTemplateName,
            language: { code: resolvedLang },
            ...(components.length > 0 ? { components } : {}),
          },
        };
        displayBody = `[Template Sent]: ${resolvedTemplateName}`;
      } else {
        if (!messageBody.trim()) {
          return NextResponse.json(
            { success: false, error: "Message body is required" },
            { status: 400 }
          );
        }

        metaPayload = {
          messaging_product: "whatsapp",
          to: recipientPhone,
          type: "text",
          text: { body: messageBody.trim() },
        };
        displayBody = messageBody.trim();
      }

      const metaRes = await fetch(
        `https://graph.facebook.com/${version}/${cleanPhoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resolvedToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(metaPayload),
        }
      );
      const metaData = await metaRes.json();

      if (metaRes.ok && metaData.messages?.[0]?.id) {
        wabaMessageId = metaData.messages[0].id;
      } else {
        metaErrorMessage =
          metaData.error?.message ||
          "Meta rejected the message (check 24h window or template).";
      }
    } catch (metaErr: any) {
      console.error("Meta API Error:", metaErr);
      metaErrorMessage =
        metaErr.message || "Network timeout while contacting Meta API.";
    }

    const sentAt = new Date();
    const msgStatus = wabaMessageId ? "SENT" : "FAILED";
    let isOverMonthlyQuota = session.isOverMonthlyQuota;
    let msgCost = 0;

    if (wabaMessageId && messageType !== "template") {
      const ownerUser = await prisma.user.findUnique({
        where: { id: ownerUserId },
        select: { serviceRate: true },
      });
      const quotaRes = await consumeServiceReplyQuota({
        userId: ownerUserId,
        wabaId: wabaAccount.wabaId,
        phoneNumberId: cleanPhoneId,
        serviceRate: ownerUser?.serviceRate ?? 0.155,
      });
      isOverMonthlyQuota = quotaRes.isOverMonthlyQuota;
      msgCost = quotaRes.cost;
    }

    const newMessage = await prisma.chatMessage.create({
      data: {
        chatSessionId: session.id,
        direction: "OUTBOUND",
        senderType: "AGENT",
        senderName: agentName,
        messageBody: displayBody,
        messageType: finalMsgType,
        mediaUrl: savedMediaUrl,
        mimeType: savedMimeType,
        fileName: savedFileName,
        fileSize: savedFileSize,
        latitude: savedLat,
        longitude: savedLng,
        locationName,
        locationAddress,
        templateName: messageType === "template" ? resolvedTemplateName : null,
        messageCategory: resolvedCategory,
        cost: msgCost,
        status: msgStatus,
        wabaMessageId,
      },
    });

    if (wabaMessageId) {
      try {
        await prisma.campaignLog.create({
          data: {
            userId: ownerUserId,
            campaignName: "Live_Agent_Chat",
            templateName:
              messageType === "template"
                ? resolvedTemplateName
                : "Chat_Message",
            channel: channelNumber,
            recipient: recipientPhone,
            status: "SENT",
            messageId: wabaMessageId,
            cost: msgCost,
            errorDetails: "N/A",
            sentAt,
            deliveredAt: null,
            readAt: null,
          },
        });
      } catch (logErr: any) {
        console.error("Chat CampaignLog create error:", logErr.message);
      }
    }

    await prisma.chatSession.update({
      where: { id: session.id },
      data: {
        lastMessage: displayBody,
        lastMessageAt: sentAt,
        unreadCount: 0,
        isOverMonthlyQuota,
        isBotActive: false,
      },
    });

    const formattedMessage = formatMessageRecord(newMessage);

    if (!wabaMessageId) {
      return NextResponse.json({
        success: false,
        warning: metaErrorMessage,
        error: metaErrorMessage || "Failed to send message via WhatsApp API",
        message: formattedMessage,
      });
    }

    return NextResponse.json({ success: true, message: formattedMessage });
  } catch (error: any) {
    console.log("Messages API Error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}