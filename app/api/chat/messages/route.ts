import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";
import {
  computeWindowState,
  consumeServiceReplyQuota,
} from "@/lib/liveChatService";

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
    const sessionId = searchParams.get("sessionId")?.trim();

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

    const messages = await prisma.chatMessage.findMany({
      where: { chatSessionId: session.id },
      orderBy: { createdAt: "asc" },
    });

    const notes = await prisma.chatNote.findMany({
      where: { chatSessionId: session.id },
      orderBy: { createdAt: "desc" },
    });

    const approvedTemplates = await prisma.whatsAppTemplate.findMany({
      where: {
        status: "APPROVED",
        ...(session.userId ? { userId: session.userId } : {}),
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        language: true,
        category: true,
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
    const action = (formData.get("action") as string) || "SEND";
    const sessionId = String(formData.get("sessionId") || "").trim();
    const messageBody = (formData.get("messageBody") as string) || "";
    const agentName = (formData.get("agentName") as string) || "Admin Agent";
    const messageType = String(formData.get("messageType") || "text").toLowerCase();
    const templateLanguage = (formData.get("templateLanguage") as string) || "";
    const mediaFile = formData.get("mediaFile") as File | null;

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

    if (action === "NOTE") {
      if (!messageBody.trim()) {
        return NextResponse.json(
          { success: false, error: "Note body is required" },
          { status: 400 }
        );
      }

      const note = await prisma.chatNote.create({
        data: {
          chatSessionId: session.id,
          agentName,
          noteBody: messageBody.trim(),
        },
      });
      return NextResponse.json({ success: true, note });
    }

    // 24-Hour Customer Service Window check (templates allowed even after 24h)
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

    // Resolve matching WABA Account strictly within tenant scope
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
              ? [{ displayPhone: { contains: cleanChannel.slice(-10) } }]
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
    const recipientPhone = String(session.customerPhone || "").replace(/\D/g, "");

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

      if (mediaFile && mediaFile.size > 0) {
        const metaUploadForm = new FormData();
        metaUploadForm.append("messaging_product", "whatsapp");
        metaUploadForm.append("file", mediaFile, mediaFile.name);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);

        const uploadRes = await fetch(
          `https://graph.facebook.com/v21.0/${cleanPhoneId}/media`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${resolvedToken}` },
            body: metaUploadForm,
            signal: controller.signal,
          }
        );
        clearTimeout(timeoutId);
        const uploadData = await uploadRes.json();

        if (!uploadData.id) {
          return NextResponse.json(
            {
              success: false,
              error:
                "Meta Media Upload Failed: " +
                (uploadData.error?.message || JSON.stringify(uploadData)),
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

        // Save local preview copy for instant panel display
        try {
          const buf = Buffer.from(await mediaFile.arrayBuffer());
          const extFromName = path.extname(mediaFile.name).replace(".", "") || "bin";
          const uploadDir = path.join(process.cwd(), "public", "uploads", "live-chat");
          fs.mkdirSync(uploadDir, { recursive: true });
          const localName = `${Date.now()}_${uploadData.id}.${extFromName}`;
          fs.writeFileSync(path.join(uploadDir, localName), buf);
          savedMediaUrl = `/uploads/live-chat/${localName}`;
        } catch {
          savedMediaUrl = `https://graph.facebook.com/v21.0/${uploadData.id}`;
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
            { success: false, error: "Valid latitude and longitude are required" },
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
          messageBody.trim() ||
          locationName ||
          `Location: ${lat}, ${lng}`;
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

        const headerType =
          (dbTemplate as any)?.headerType?.toUpperCase() || "NONE";
        if (
          headerType === "IMAGE" ||
          headerType === "VIDEO" ||
          headerType === "DOCUMENT"
        ) {
          const mediaKey =
            headerType === "VIDEO"
              ? "video"
              : headerType === "DOCUMENT"
              ? "document"
              : "image";
          let mediaLink = (dbTemplate as any)?.headerMediaUrl;
          if (!mediaLink || !mediaLink.startsWith("http")) {
            mediaLink =
              headerType === "VIDEO"
                ? "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
                : headerType === "DOCUMENT"
                ? "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"
                : "https://images.unsplash.com/photo-1526947425960-945c6e72858f";
          }
          components.push({
            type: "header",
            parameters: [{ type: mediaKey, [mediaKey]: { link: mediaLink } }],
          });
        }

        const bodyText = dbTemplate?.bodyText || "";
        const varMatches = bodyText.match(/\{\{\d+\}\}/g);
        if (varMatches && varMatches.length > 0) {
          const uniqueVars = Array.from(new Set(varMatches));
          const customerFallbackName = session.customerName || "Customer";
          components.push({
            type: "body",
            parameters: uniqueVars.map((_, idx) => ({
              type: "text",
              text: idx === 0 ? customerFallbackName : "Details",
            })),
          });
        }

        metaPayload = {
          messaging_product: "whatsapp",
          recipient_type: "individual",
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
          text: { body: messageBody },
        };
        finalMsgType = "text";
      }

      const sendController = new AbortController();
      const sendTimeoutId = setTimeout(() => sendController.abort(), 12000);

      const metaRes = await fetch(
        `https://graph.facebook.com/v21.0/${cleanPhoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resolvedToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(metaPayload),
          signal: sendController.signal,
        }
      );
      clearTimeout(sendTimeoutId);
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

    if (!wabaMessageId) {
      return NextResponse.json(
        {
          success: false,
          error: metaErrorMessage || "Message failed to send via Meta API.",
          message: newMessage,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, message: newMessage });
  } catch (error: any) {
    console.log("Messages API Error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}