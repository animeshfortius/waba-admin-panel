import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";
import {
  computeWindowState,
  consumeServiceReplyQuota,
} from "@/lib/liveChatService";
import { deductMessageBalance } from "@/lib/billingDeduction";
import {
  cleanupExpiredMedia30Days,
  uploadMediaToSupabase,
} from "@/lib/supabaseMediaStorage";

function sanitizeFileName(name: string) {
  return String(name || "file").replace(/[^a-zA-Z0-9._-]/g, "_");
}

function normalizeId(val?: string | null): string {
  return String(val || "")
    .replace(/^WABA_/i, "")
    .replace(/^PHONE_/i, "")
    .trim();
}

function writeFileSafe(targetPath: string, buf: Buffer) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, buf);
}

function normalizeAudioForMeta(file: File, rawMime: string) {
  const baseMime = String(rawMime || file.type || "audio/ogg")
    .split(";")[0]
    .trim()
    .toLowerCase();

  if (baseMime === "audio/webm" || baseMime === "audio/opus") {
    return {
      metaMime: "audio/ogg",
      ext: "ogg",
      savedMime: "audio/ogg",
    };
  }
  if (
    baseMime === "audio/mp4" ||
    baseMime === "audio/x-m4a" ||
    baseMime === "audio/m4a"
  ) {
    return {
      metaMime: "audio/mp4",
      ext: "m4a",
      savedMime: "audio/mp4",
    };
  }
  if (baseMime === "audio/mpeg" || baseMime === "audio/mp3") {
    return {
      metaMime: "audio/mpeg",
      ext: "mp3",
      savedMime: "audio/mpeg",
    };
  }
  if (baseMime === "audio/aac") {
    return {
      metaMime: "audio/aac",
      ext: "aac",
      savedMime: "audio/aac",
    };
  }
  if (baseMime === "audio/amr") {
    return {
      metaMime: "audio/amr",
      ext: "amr",
      savedMime: "audio/amr",
    };
  }

  return {
    metaMime: baseMime || "audio/ogg",
    ext: "ogg",
    savedMime: baseMime || "audio/ogg",
  };
}

async function sendApprovedTemplateViaMeta(params: {
  version: string;
  cleanPhoneId: string;
  resolvedToken: string;
  recipientPhone: string;
  templateName: string;
  templateLanguage: string;
  templateVars: string[];
  sessionOwnerWhere: any;
  wabaId?: string | null;
}) {
  const cleanWaba = normalizeId(params.wabaId);
  const approvedTpl =
    (cleanWaba
      ? await prisma.whatsAppTemplate.findFirst({
          where: {
            name: params.templateName,
            status: "APPROVED",
            ...params.sessionOwnerWhere,
            OR: [{ wabaId: cleanWaba }, { wabaId: `WABA_${cleanWaba}` }],
          },
        })
      : null) ||
    (await prisma.whatsAppTemplate.findFirst({
      where: {
        name: params.templateName,
        status: "APPROVED",
        ...params.sessionOwnerWhere,
      },
    }));

  if (!approvedTpl) {
    return {
      ok: false as const,
      error: `Approved template "${params.templateName}" not found for this account/channel.`,
      approvedTpl: null,
      wabaMessageId: null,
      metaError: null,
    };
  }

  const components: any[] = [];
  if (params.templateVars.length > 0) {
    components.push({
      type: "body",
      parameters: params.templateVars.map((text) => ({
        type: "text",
        text,
      })),
    });
  }

  const tplPayload: any = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: params.recipientPhone,
    type: "template",
    template: {
      name: approvedTpl.name,
      language: {
        code: approvedTpl.language || params.templateLanguage || "en_US",
      },
      ...(components.length > 0 ? { components } : {}),
    },
  };

  const res = await fetch(
    `https://graph.facebook.com/${params.version}/${params.cleanPhoneId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.resolvedToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(tplPayload),
    }
  );

  const data = await res.json();
  if (!res.ok) {
    return {
      ok: false as const,
      error: data?.error?.message || "Failed to send template via Meta",
      approvedTpl,
      wabaMessageId: null,
      metaError: data?.error || null,
    };
  }

  return {
    ok: true as const,
    error: null,
    approvedTpl,
    wabaMessageId: data?.messages?.[0]?.id || null,
    metaError: null,
  };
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

    cleanupExpiredMedia30Days(prisma).catch(() => {});

    const fallbackAgentLabel = tenant.userId
      ? `Agent (${tenant.userId.slice(0, 8)})`
      : "Agent";
    const contentType = req.headers.get("content-type") || "";
    let sessionId = "";
    let requestedPhoneNumberId: string | null = null;
    let requestedWabaId: string | null = null;
    let messageType = "text";
    let messageBody = "";
    let agentName = fallbackAgentLabel;
    let mediaUrl: string | null = null;
    let mimeType: string | null = null;
    let fileName: string | null = null;
    let fileSize: number | null = null;
    let latitude: number | null = null;
    let longitude: number | null = null;
    let locationName: string | null = null;
    let locationAddress: string | null = null;
    let templateName: string | null = null;
    let fallbackTemplateName: string | null = null;
    let templateLanguage = "en_US";
    let templateCategory = "UTILITY";
    let templateVars: string[] = [];
    let uploadedMediaFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      sessionId = String(formData.get("sessionId") || "").trim();
      requestedPhoneNumberId = formData.get("phoneNumberId")
        ? String(formData.get("phoneNumberId")).trim()
        : null;
      requestedWabaId = formData.get("wabaId")
        ? String(formData.get("wabaId")).trim()
        : null;
      messageType = String(formData.get("messageType") || "text").toLowerCase();
      messageBody = String(formData.get("messageBody") || "").trim();
      agentName = String(
        formData.get("agentName") || fallbackAgentLabel
      ).trim();
      mediaUrl = formData.get("mediaUrl")
        ? String(formData.get("mediaUrl")).trim()
        : null;
      mimeType = formData.get("mimeType")
        ? String(formData.get("mimeType")).trim()
        : null;
      fileName = formData.get("fileName")
        ? String(formData.get("fileName")).trim()
        : null;
      fileSize = formData.get("fileSize")
        ? Number(formData.get("fileSize"))
        : null;
      latitude =
        formData.get("latitude") !== null && formData.get("latitude") !== ""
          ? Number(formData.get("latitude"))
          : null;
      longitude =
        formData.get("longitude") !== null && formData.get("longitude") !== ""
          ? Number(formData.get("longitude"))
          : null;
      locationName = formData.get("locationName")
        ? String(formData.get("locationName")).trim()
        : null;
      locationAddress = formData.get("locationAddress")
        ? String(formData.get("locationAddress")).trim()
        : null;
      templateName = formData.get("templateName")
        ? String(formData.get("templateName")).trim()
        : null;
      fallbackTemplateName = formData.get("fallbackTemplateName")
        ? String(formData.get("fallbackTemplateName")).trim()
        : process.env.DEFAULT_FALLBACK_TEMPLATE_NAME
        ? String(process.env.DEFAULT_FALLBACK_TEMPLATE_NAME).trim()
        : null;
      templateLanguage = formData.get("templateLanguage")
        ? String(formData.get("templateLanguage")).trim()
        : "en_US";
      templateCategory = String(
        formData.get("templateCategory") || "UTILITY"
      ).toUpperCase();

      const rawVars = formData.get("templateVars");
      if (typeof rawVars === "string" && rawVars.trim()) {
        try {
          const parsedVars = JSON.parse(rawVars);
          if (Array.isArray(parsedVars)) {
            templateVars = parsedVars.map((v) => String(v));
          }
        } catch {
          templateVars = rawVars
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean);
        }
      }

      const fileField = formData.get("mediaFile");
      if (fileField instanceof File && fileField.size > 0) {
        uploadedMediaFile = fileField;
      }
    } else {
      const body = await req.json();
      sessionId = String(body?.sessionId || "").trim();
      requestedPhoneNumberId = body?.phoneNumberId
        ? String(body.phoneNumberId).trim()
        : null;
      requestedWabaId = body?.wabaId ? String(body.wabaId).trim() : null;
      messageType = String(body?.messageType || "text").toLowerCase();
      messageBody = String(body?.messageBody || "").trim();
      agentName = String(body?.agentName || fallbackAgentLabel).trim();
      mediaUrl = body?.mediaUrl ? String(body.mediaUrl).trim() : null;
      mimeType = body?.mimeType ? String(body.mimeType).trim() : null;
      fileName = body?.fileName ? String(body.fileName).trim() : null;
      fileSize = body?.fileSize ? Number(body.fileSize) : null;
      latitude =
        body?.latitude !== undefined &&
        body?.latitude !== null &&
        body?.latitude !== ""
          ? Number(body.latitude)
          : null;
      longitude =
        body?.longitude !== undefined &&
        body?.longitude !== null &&
        body?.longitude !== ""
          ? Number(body.longitude)
          : null;
      locationName = body?.locationName ? String(body.locationName).trim() : null;
      locationAddress = body?.locationAddress
        ? String(body.locationAddress).trim()
        : null;
      templateName = body?.templateName ? String(body.templateName).trim() : null;
      fallbackTemplateName = body?.fallbackTemplateName
        ? String(body.fallbackTemplateName).trim()
        : process.env.DEFAULT_FALLBACK_TEMPLATE_NAME
        ? String(process.env.DEFAULT_FALLBACK_TEMPLATE_NAME).trim()
        : null;
      templateLanguage = body?.templateLanguage
        ? String(body.templateLanguage).trim()
        : "en_US";
      templateCategory = String(
        body?.templateCategory || "UTILITY"
      ).toUpperCase();
      templateVars = Array.isArray(body?.templateVars)
        ? body.templateVars.map((v: any) => String(v))
        : [];
    }

    if (!sessionId) {
      return NextResponse.json(
        { success: false, error: "sessionId is required" },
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
        { success: false, error: "Chat session not found or access denied" },
        { status: 404 }
      );
    }

    const sessionOwnerWhere = session.userId
      ? { userId: session.userId }
      : ownerWhere;

    const cleanChannelDigits = String(session.channel || "")
      .replace(/\D/g, "")
      .slice(-10);

    const effectivePhoneId = requestedPhoneNumberId || session.phoneNumberId;
    const effectiveWabaId = requestedWabaId || session.wabaId;

    let wabaAccount =
      (effectivePhoneId
        ? await prisma.wabaAccount.findFirst({
            where: {
              ...sessionOwnerWhere,
              OR: [
                { phoneNumberId: effectivePhoneId },
                { phoneNumberId: normalizeId(effectivePhoneId) },
                { phoneNumberId: `PHONE_${normalizeId(effectivePhoneId)}` },
              ],
            },
          })
        : null) ||
      (effectiveWabaId
        ? await prisma.wabaAccount.findFirst({
            where: {
              ...sessionOwnerWhere,
              OR: [
                { wabaId: effectiveWabaId },
                { wabaId: normalizeId(effectiveWabaId) },
                { wabaId: `WABA_${normalizeId(effectiveWabaId)}` },
              ],
            },
          })
        : null) ||
      (await prisma.wabaAccount.findFirst({
        where: {
          ...sessionOwnerWhere,
          ...(cleanChannelDigits
            ? { displayPhone: { contains: cleanChannelDigits } }
            : {}),
        },
        orderBy: { isDefault: "desc" },
      }));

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
    const rawPhoneId = String(
      wabaAccount?.phoneNumberId || effectivePhoneId || ""
    ).trim();
    const cleanPhoneId = normalizeId(rawPhoneId);
    const recipientPhone = String(session.customerPhone || "").replace(
      /\D/g,
      ""
    );

    if (!cleanPhoneId || !resolvedToken) {
      return NextResponse.json(
        {
          success: false,
          error: "Active WABA Phone Number ID or Access Token missing",
        },
        { status: 400 }
      );
    }

    if (!recipientPhone) {
      return NextResponse.json(
        { success: false, error: "Recipient phone number missing on session" },
        { status: 400 }
      );
    }

    const version = process.env.META_API_VERSION || "v21.0";
    const origin = new URL(req.url).origin;
    const ownerUserId = session.userId || wabaAccount?.userId || tenant.userId;
    const channelLabel =
      wabaAccount?.displayName ||
      wabaAccount?.displayPhone ||
      session.channel ||
      cleanPhoneId;

    const win = computeWindowState(
      session.lastCustomerMessageAt || session.lastMessageAt
    );

    const executeFallbackIfConfigured = async (reasonText: string) => {
      if (!fallbackTemplateName) return null;

      const fbRes = await sendApprovedTemplateViaMeta({
        version,
        cleanPhoneId,
        resolvedToken,
        recipientPhone,
        templateName: fallbackTemplateName,
        templateLanguage,
        templateVars,
        sessionOwnerWhere,
        wabaId: wabaAccount?.wabaId || effectiveWabaId,
      });

      const fbStatus = fbRes.ok ? "SENT" : "FAILED";
      const fbBody =
        fbRes.approvedTpl?.bodyText ||
        messageBody ||
        `[Fallback Template]: ${fallbackTemplateName}`;

      await prisma.campaignLog.create({
        data: {
          userId: ownerUserId,
          campaignName: `FALLBACK_${fallbackTemplateName}`,
          channel: channelLabel,
          recipient: recipientPhone,
          templateName: fallbackTemplateName,
          status: fbStatus,
          messageId: fbRes.wabaMessageId,
          errorDetails: `FALLBACK: ${reasonText}${
            fbRes.error ? ` | ${fbRes.error}` : ""
          }`,
          cost: 0,
          sentAt: new Date(),
        },
      });

      const savedFallbackMsg = await prisma.chatMessage.create({
        data: {
          chatSessionId: session.id,
          direction: "OUTBOUND",
          senderType: "AGENT",
          senderName: agentName,
          messageBody: fbBody,
          messageType: "template",
          templateName: fallbackTemplateName,
          messageCategory: "FALLBACK",
          cost: 0,
          status: fbStatus,
          wabaMessageId: fbRes.wabaMessageId,
        },
      });

      const sentAt = new Date();
      const updatedSession = await prisma.chatSession.update({
        where: { id: session.id },
        data: {
          status: "OPEN",
          unreadCount: 0,
          lastMessage: fbBody,
          lastMessageAt: sentAt,
        },
      });

      return {
        fallbackUsed: true,
        fallbackSent: fbRes.ok,
        error: fbRes.error,
        message: savedFallbackMsg,
        session: updatedSession,
      };
    };

    if (messageType !== "template" && !win.isWindowOpen) {
      const fbOutcome = await executeFallbackIfConfigured(
        "24-hour customer service window expired"
      );
      if (fbOutcome?.fallbackSent) {
        return NextResponse.json({
          success: true,
          fallback: true,
          message: fbOutcome.message,
          session: fbOutcome.session,
        });
      }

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

    const metaPayload: any = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: recipientPhone,
    };

    let displayBodyText = messageBody;
    let finalMsgType = messageType;
    let savedMediaUrl = mediaUrl;
    let inlineDataUrl: string | null = null;
    let savedMimeType = mimeType;
    let savedFileName = fileName;
    let savedFileSize = fileSize;
    let resolvedTemplateName: string | null = null;
    let msgCategory = "SERVICE";
    let wabaMessageId: string | null = null;

    if (uploadedMediaFile) {
      const rawBuf = Buffer.from(await uploadedMediaFile.arrayBuffer());
      const detectedMime = String(
        savedMimeType || uploadedMediaFile.type || "application/octet-stream"
      )
        .split(";")[0]
        .trim()
        .toLowerCase();

      const isImage = detectedMime.startsWith("image/");
      const isVideo = detectedMime.startsWith("video/");
      const isAudio =
        detectedMime.startsWith("audio/") || messageType === "audio";

      finalMsgType = isImage
        ? "image"
        : isVideo
        ? "video"
        : isAudio
        ? "audio"
        : "document";

      let uploadMime = detectedMime;
      let uploadFileName = sanitizeFileName(
        savedFileName || uploadedMediaFile.name || `file_${Date.now()}`
      );

      if (finalMsgType === "audio") {
        const audioNorm = normalizeAudioForMeta(uploadedMediaFile, detectedMime);
        uploadMime = audioNorm.metaMime;
        savedMimeType = audioNorm.savedMime;
        const baseWithoutExt =
          path.basename(uploadFileName, path.extname(uploadFileName)) ||
          `voice_${Date.now()}`;
        uploadFileName = `${baseWithoutExt}.${audioNorm.ext}`;
      } else {
        savedMimeType = detectedMime;
      }

      savedFileName = uploadFileName;
      savedFileSize = savedFileSize ?? uploadedMediaFile.size;

      const uploadBlob = new Blob([new Uint8Array(rawBuf)], {
        type: uploadMime,
      });
      const metaUploadForm = new FormData();
      metaUploadForm.append("messaging_product", "whatsapp");
      metaUploadForm.append("file", uploadBlob, uploadFileName);

      const uploadRes = await fetch(
        `https://graph.facebook.com/${version}/${cleanPhoneId}/media`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${resolvedToken}` },
          body: metaUploadForm,
        }
      );
      const uploadData = await uploadRes.json();

      if (!uploadRes.ok || !uploadData?.id) {
        const fbOutcome = await executeFallbackIfConfigured(
          uploadData?.error?.message || "Media upload to Meta failed"
        );
        if (fbOutcome?.fallbackSent) {
          return NextResponse.json({
            success: true,
            fallback: true,
            message: fbOutcome.message,
            session: fbOutcome.session,
          });
        }

        return NextResponse.json(
          {
            success: false,
            error:
              uploadData?.error?.message ||
              "Failed to upload media to Meta WhatsApp API",
            metaError: uploadData?.error || null,
          },
          { status: 400 }
        );
      }

      const ext =
        path.extname(uploadFileName).replace(".", "") ||
        (isImage ? "png" : isVideo ? "mp4" : isAudio ? "ogg" : "bin");
      const localName = `${Date.now()}_${uploadData.id}.${ext}`;

      const supabaseUrl = await uploadMediaToSupabase({
        objectPath: `live-chat/${localName}`,
        buffer: rawBuf,
        contentType: savedMimeType || uploadMime,
      });

      try {
        writeFileSafe(
          path.join(process.cwd(), "public", "uploads", "live-chat", localName),
          rawBuf
        );
      } catch {
        // Ignore if public dir is not writable
      }

      try {
        writeFileSafe(
          path.join("/tmp", "uploads", "live-chat", localName),
          rawBuf
        );
      } catch {
        // Ignore if /tmp is unavailable
      }

      savedMediaUrl = supabaseUrl || `/api/uploads/${localName}`;

      if (!supabaseUrl && rawBuf.byteLength <= 3.5 * 1024 * 1024) {
        inlineDataUrl = `data:${savedMimeType};base64,${rawBuf.toString(
          "base64"
        )}`;
      }

      metaPayload.type = finalMsgType;
      metaPayload[finalMsgType] = {
        id: uploadData.id,
        ...(messageBody && finalMsgType !== "audio"
          ? { caption: messageBody }
          : {}),
        ...(finalMsgType === "document"
          ? { filename: savedFileName }
          : {}),
      };

      displayBodyText =
        messageBody ||
        `[${finalMsgType.toUpperCase()}: ${savedFileName || "Media"}]`;
    } else if (messageType === "template") {
      const tplName = String(templateName || messageBody || "").trim();
      if (!tplName) {
        return NextResponse.json(
          {
            success: false,
            error: "templateName is required for template message",
          },
          { status: 400 }
        );
      }

      const cleanWaba = normalizeId(wabaAccount?.wabaId || effectiveWabaId);
      const approvedTpl =
        (cleanWaba
          ? await prisma.whatsAppTemplate.findFirst({
              where: {
                name: tplName,
                status: "APPROVED",
                ...sessionOwnerWhere,
                OR: [{ wabaId: cleanWaba }, { wabaId: `WABA_${cleanWaba}` }],
              },
            })
          : null) ||
        (await prisma.whatsAppTemplate.findFirst({
          where: {
            name: tplName,
            status: "APPROVED",
            ...sessionOwnerWhere,
          },
        }));

      if (!approvedTpl) {
        return NextResponse.json(
          {
            success: false,
            error: "Only APPROVED Meta templates can be sent.",
          },
          { status: 400 }
        );
      }

      resolvedTemplateName = approvedTpl.name;
      msgCategory = String(
        approvedTpl.category || templateCategory || "UTILITY"
      ).toUpperCase();
      finalMsgType = "template";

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

      metaPayload.type = "template";
      metaPayload.template = {
        name: approvedTpl.name,
        language: { code: approvedTpl.language || templateLanguage },
        ...(components.length > 0 ? { components } : {}),
      };

      displayBodyText =
        approvedTpl.bodyText ||
        messageBody ||
        `[Template Sent]: ${approvedTpl.name}`;
    } else if (
      ["image", "video", "document", "audio", "media"].includes(messageType)
    ) {
      const fullMediaUrl =
        savedMediaUrl && savedMediaUrl.startsWith("/")
          ? `${origin}${savedMediaUrl}`
          : savedMediaUrl;

      if (!fullMediaUrl) {
        return NextResponse.json(
          { success: false, error: `${messageType} mediaUrl is required` },
          { status: 400 }
        );
      }

      finalMsgType = messageType === "media" ? "document" : messageType;
      metaPayload.type = finalMsgType;
      metaPayload[finalMsgType] = {
        link: fullMediaUrl,
        ...(messageBody && finalMsgType !== "audio"
          ? { caption: messageBody }
          : {}),
        ...(finalMsgType === "document" && savedFileName
          ? { filename: savedFileName }
          : {}),
      };

      displayBodyText =
        messageBody ||
        savedFileName ||
        `[${finalMsgType.toUpperCase()}]`;
    } else if (messageType === "location") {
      if (
        latitude === null ||
        longitude === null ||
        Number.isNaN(latitude) ||
        Number.isNaN(longitude)
      ) {
        return NextResponse.json(
          {
            success: false,
            error: "Valid latitude and longitude are required for location",
          },
          { status: 400 }
        );
      }

      const mapsUrl = `https://www.google.com/maps?q=${encodeURIComponent(
        String(latitude)
      )},${encodeURIComponent(String(longitude))}`;

      finalMsgType = "location";
      metaPayload.type = "location";
      metaPayload.location = {
        latitude,
        longitude,
        ...(locationName ? { name: locationName } : {}),
        ...(locationAddress ? { address: locationAddress } : {}),
      };

      displayBodyText =
        messageBody || locationName || `Shared Location: ${mapsUrl}`;
    } else {
      if (!messageBody) {
        return NextResponse.json(
          { success: false, error: "messageBody cannot be empty" },
          { status: 400 }
        );
      }

      finalMsgType = "text";
      metaPayload.type = "text";
      metaPayload.text = {
        preview_url: true,
        body: messageBody,
      };
      displayBodyText = messageBody;
    }

    const metaResponse = await fetch(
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

    const metaData = await metaResponse.json();

    if (!metaResponse.ok) {
      const errMsg =
        metaData?.error?.message || "Failed to send message via Meta Cloud API";
      if (finalMsgType !== "template") {
        const fbOutcome = await executeFallbackIfConfigured(errMsg);
        if (fbOutcome?.fallbackSent) {
          return NextResponse.json({
            success: true,
            fallback: true,
            message: fbOutcome.message,
            session: fbOutcome.session,
          });
        }
      }

      return NextResponse.json(
        {
          success: false,
          error: errMsg,
          metaError: metaData?.error || null,
        },
        { status: 400 }
      );
    }

    wabaMessageId = metaData?.messages?.[0]?.id || null;

    let isOverMonthlyQuota = session.isOverMonthlyQuota;
    let msgCost = 0;

    if (finalMsgType !== "template") {
      const ownerUser = await prisma.user.findUnique({
        where: { id: ownerUserId },
        select: { serviceRate: true },
      });

      const quotaResult = await consumeServiceReplyQuota({
        userId: ownerUserId,
        wabaId: wabaAccount?.wabaId || session.wabaId || null,
        phoneNumberId: cleanPhoneId,
        serviceRate: ownerUser?.serviceRate ?? 0.155,
      });

      isOverMonthlyQuota = quotaResult.isOverMonthlyQuota;
      msgCategory = "SERVICE";

      if (!quotaResult.isFreeService && Number(quotaResult.cost || 0) > 0) {
        try {
          const ded = await deductMessageBalance({
            userId: ownerUserId,
            category: "SERVICE",
            units: 1,
            customCost: Number(quotaResult.cost),
            wabaId: wabaAccount?.wabaId || session.wabaId || null,
            phoneNumberId: cleanPhoneId,
            bypassFreeServiceQuota: true,
            description: `Paid Live Chat SERVICE reply to ${recipientPhone}`,
            referenceId: wabaMessageId || session.id,
          });
          msgCost = Number(ded?.cost ?? quotaResult.cost ?? 0);
        } catch (dedErr: any) {
          console.error("[LiveChat Send] Balance deduction failed:", dedErr?.message);
          msgCost = Number(quotaResult.cost || 0);
        }
      } else {
        msgCost = 0;
      }
    }

    const savedMessage = await prisma.chatMessage.create({
      data: {
        chatSessionId: session.id,
        direction: "OUTBOUND",
        senderType: "AGENT",
        senderName: agentName,
        messageBody: displayBodyText,
        messageType: finalMsgType,
        mediaUrl: savedMediaUrl,
        mimeType: savedMimeType,
        fileName: savedFileName,
        fileSize: savedFileSize,
        latitude,
        longitude,
        locationName,
        locationAddress,
        templateName: resolvedTemplateName,
        messageCategory: msgCategory,
        cost: msgCost,
        status: "SENT",
        wabaMessageId,
      },
    });

    const sentAt = new Date();
    const updatedSession = await prisma.chatSession.update({
      where: { id: session.id },
      data: {
        status: "OPEN",
        unreadCount: 0,
        isOverMonthlyQuota,
        lastMessage: displayBodyText,
        lastMessageAt: sentAt,
      },
    });

    const locationUrl =
      latitude !== null && longitude !== null
        ? `https://www.google.com/maps?q=${encodeURIComponent(
            String(latitude)
          )},${encodeURIComponent(String(longitude))}`
        : null;

    return NextResponse.json({
      success: true,
      message: {
        ...savedMessage,
        mediaUrl: savedMediaUrl,
        fileUrl: savedMediaUrl,
        url: savedMediaUrl,
        inlineDataUrl,
        locationUrl,
        googleMapsUrl: locationUrl,
      },
      session: updatedSession,
    });
  } catch (error: any) {
    console.error("[LiveChat Send] Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}