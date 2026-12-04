import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant-auth";

type AiReplyMode = "STRICT_TRAINING" | "TRAINING_FIRST";

const CHANNEL_PREFIX_RE = /^\[CHANNEL:([^\]]+)\]\s*/i;

function normalizeChannelKey(raw?: string | null): string {
  const cleaned = String(raw || "")
    .replace(/^PHONE_/i, "")
    .trim();
  return cleaned || "DEFAULT_CHANNEL";
}

function encodeChannelDocContent(channelKey: string, content: string): string {
  const key = normalizeChannelKey(channelKey);
  const stripped = String(content || "").replace(CHANNEL_PREFIX_RE, "").trim();
  return `[CHANNEL:${key}] ${stripped}`;
}

function decodeChannelDoc(doc: any) {
  const rawContent = String(doc?.content || "");
  const match = rawContent.match(CHANNEL_PREFIX_RE);
  const channelKey = match?.[1]
    ? normalizeChannelKey(match[1])
    : "DEFAULT_CHANNEL";
  const cleanContent = rawContent.replace(CHANNEL_PREFIX_RE, "").trim();
  return {
    ...doc,
    channelKey,
    content: cleanContent,
  };
}

function parseMetaJson(canvasJson?: string | null): {
  handoffKeywords?: string;
  replyMode?: AiReplyMode;
  channelConfigs?: Record<string, any>;
} {
  if (!canvasJson) return {};
  try {
    const parsed = JSON.parse(canvasJson);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function generateAiCompletion(params: {
  provider: string;
  model: string;
  apiKey: string;
  systemPrompt: string;
  knowledgeContext: string;
  replyMode: AiReplyMode;
  userPrompt: string;
}) {
  const {
    provider,
    model,
    apiKey,
    systemPrompt,
    knowledgeContext,
    replyMode,
    userPrompt,
  } = params;

  const modeRule =
    replyMode === "STRICT_TRAINING"
      ? "STRICT RULE: Answer ONLY using the provided KNOWLEDGE BASE for this channel. If the answer is not clearly present in the KNOWLEDGE BASE, politely say you do not have that information and offer to connect with a human agent. Do not invent facts."
      : "PRIORITY RULE: Always prioritize facts from the provided KNOWLEDGE BASE for this channel first. Only use general helpful assistance if the knowledge base does not cover the question.";

  const combinedSystem = [
    systemPrompt.trim(),
    modeRule,
    knowledgeContext.trim()
      ? `\n--- CHANNEL KNOWLEDGE BASE ---\n${knowledgeContext.trim()}`
      : "\n--- CHANNEL KNOWLEDGE BASE ---\n(No training documents added for this channel yet.)",
  ]
    .filter(Boolean)
    .join("\n");

  if (String(provider).toUpperCase() === "GEMINI") {
    const resolvedModel = model.trim() || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      resolvedModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: combinedSystem
          ? { parts: [{ text: combinedSystem }] }
          : undefined,
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        data?.error?.message || "Failed to get response from Gemini API"
      );
    }

    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: any) => p?.text || "")
        .join("")
        .trim() || "";

    if (!text) {
      throw new Error("Empty response returned by Gemini");
    }
    return text;
  }

  // Default: OPENAI
  const resolvedModel = model.trim() || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: resolvedModel,
      temperature: replyMode === "STRICT_TRAINING" ? 0.15 : 0.4,
      messages: [
        ...(combinedSystem
          ? [{ role: "system", content: combinedSystem }]
          : []),
        { role: "user", content: userPrompt },
      ],
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error?.message || "Failed to get response from OpenAI API"
    );
  }

  const text = data?.choices?.[0]?.message?.content?.trim() || "";
  if (!text) {
    throw new Error("Empty response returned by OpenAI");
  }
  return text;
}

async function resolveOwnerId(req: Request, body?: any) {
  const tenant = await getTenantContext();
  if (!tenant) {
    return { tenant: null, ownerId: null };
  }

  const { searchParams } = new URL(req.url);
  const requestedUserId = body?.userId || searchParams.get("userId");
  const ownerId =
    requestedUserId &&
    requestedUserId !== "ALL" &&
    (tenant.isSuperAdmin || tenant.allowedUserIds?.includes(requestedUserId))
      ? requestedUserId
      : tenant.userId;

  return { tenant, ownerId };
}

async function getUserChannels(ownerId: string) {
  const accounts = await prisma.wabaAccount.findMany({
    where: {
      userId: ownerId,
      AND: [
        { phoneNumberId: { not: "" } },
        { accessToken: { not: "" } },
      ],
    },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      phoneNumberId: true,
      wabaId: true,
      displayPhone: true,
      displayName: true,
      status: true,
      isDefault: true,
    },
  });

  const activeAccounts = accounts.filter((acc) => {
    const st = String(acc.status || "").trim().toUpperCase();
    return (
      !st ||
      ["ACTIVE", "CONNECTED", "VERIFIED", "APPROVED", "ONLINE"].includes(st)
    );
  });

  const listToUse = activeAccounts.length > 0 ? activeAccounts : accounts;

  if (listToUse.length === 0) {
    return [
      {
        id: "DEFAULT_CHANNEL",
        label: "Default WhatsApp Channel",
        phoneNumberId: null,
        wabaId: null,
      },
    ];
  }

  return listToUse.map((acc) => {
    const cleanPhoneId = normalizeChannelKey(acc.phoneNumberId || acc.wabaId);
    const title = acc.displayName || acc.displayPhone || cleanPhoneId;
    const suffix = acc.displayPhone
      ? ` (${acc.displayPhone})`
      : ` (${cleanPhoneId})`;
    return {
      id: cleanPhoneId,
      label: `${title}${suffix}`,
      phoneNumberId: acc.phoneNumberId,
      wabaId: acc.wabaId,
    };
  });
}

export async function GET(req: Request) {
  try {
    const { tenant, ownerId } = await resolveOwnerId(req);
    if (!tenant || !ownerId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const channels = await getUserChannels(ownerId);
    const channelKey = normalizeChannelKey(
      searchParams.get("channelKey") ||
        searchParams.get("phoneNumberId") ||
        channels[0]?.id
    );

    const botConfig = await prisma.chatbotConfig.findFirst({
      where: {
        userId: ownerId,
        mode: "AI_CHAT",
      },
      orderBy: { updatedAt: "desc" },
    });

    const parsedMeta = parseMetaJson(botConfig?.canvasJson);
    const perChannel = parsedMeta.channelConfigs?.[channelKey] || {};

    const rawDocs = await prisma.aiKnowledgeBase.findMany({
      where: { userId: ownerId },
      orderBy: { createdAt: "desc" },
    });

    const allDecodedDocs = rawDocs.map(decodeChannelDoc);
    const knowledgeDocs = allDecodedDocs.filter(
      (d) =>
        d.channelKey === channelKey ||
        (channelKey === channels[0]?.id && d.channelKey === "DEFAULT_CHANNEL")
    );

    const aiLogs = await prisma.aiChatLog.findMany({
      where: { userId: ownerId },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    const aiEnabled =
      typeof perChannel.aiEnabled === "boolean"
        ? perChannel.aiEnabled
        : botConfig
        ? Boolean(botConfig.isActive)
        : true;

    const replyMode: AiReplyMode =
      perChannel.replyMode === "TRAINING_FIRST"
        ? "TRAINING_FIRST"
        : parsedMeta.replyMode === "TRAINING_FIRST"
        ? "TRAINING_FIRST"
        : "STRICT_TRAINING";

    const aiProvider = String(
      perChannel.aiProvider || botConfig?.aiProvider || "OPENAI"
    ).toUpperCase();

    const aiModel = String(
      perChannel.aiModel ||
        botConfig?.aiModel ||
        (aiProvider === "GEMINI" ? "gemini-2.5-flash" : "gpt-4o-mini")
    );

    const aiSystemPrompt = String(
      perChannel.aiSystemPrompt ||
        botConfig?.aiSystemPrompt ||
        "Answer strictly using the trained knowledge base for this channel. If the answer is not in the training data, politely ask the customer to connect with a human agent instead of guessing."
    );

    const handoffKeywords = String(
      perChannel.handoffKeywords ||
        botConfig?.keywords ||
        parsedMeta.handoffKeywords ||
        "agent, human, executive, complaint, call, manager"
    );

    return NextResponse.json({
      success: true,
      channelKey,
      channels,
      aiEnabled,
      replyMode,
      aiProvider,
      aiModel,
      hasSavedApiKey: Boolean(perChannel.aiApiKey || botConfig?.aiApiKey),
      aiSystemPrompt,
      handoffKeywords,
      knowledgeDocs,
      aiLogs,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load AI module" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { tenant, ownerId } = await resolveOwnerId(req, body);
    if (!tenant || !ownerId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const action = String(body?.action || "").toUpperCase();
    const channels = await getUserChannels(ownerId);
    const channelKey = normalizeChannelKey(
      body?.channelKey || body?.phoneNumberId || channels[0]?.id
    );

    if (action === "SAVE_CONFIG") {
      const aiEnabled =
        typeof body?.aiEnabled === "boolean" ? body.aiEnabled : true;
      const replyMode: AiReplyMode =
        body?.replyMode === "TRAINING_FIRST"
          ? "TRAINING_FIRST"
          : "STRICT_TRAINING";
      const aiProvider = String(body?.aiProvider || "OPENAI").toUpperCase();
      const aiModel = String(
        body?.aiModel ||
          (aiProvider === "GEMINI" ? "gemini-2.5-flash" : "gpt-4o-mini")
      ).trim();
      const aiSystemPrompt = String(body?.aiSystemPrompt || "").trim();
      const handoffKeywords = String(
        body?.handoffKeywords ||
          "agent, human, executive, complaint, call, manager"
      ).trim();
      const newApiKey = body?.aiApiKey ? String(body.aiApiKey).trim() : "";

      const existing = await prisma.chatbotConfig.findFirst({
        where: { userId: ownerId, mode: "AI_CHAT" },
        orderBy: { updatedAt: "desc" },
      });

      const prevMeta = parseMetaJson(existing?.canvasJson);
      const prevChannelMap =
        prevMeta.channelConfigs && typeof prevMeta.channelConfigs === "object"
          ? prevMeta.channelConfigs
          : {};
      const prevChannelCfg = prevChannelMap[channelKey] || {};

      const updatedChannelCfg = {
        aiEnabled,
        replyMode,
        aiProvider,
        aiModel,
        aiSystemPrompt,
        handoffKeywords,
        ...(newApiKey
          ? { aiApiKey: newApiKey }
          : prevChannelCfg.aiApiKey
          ? { aiApiKey: prevChannelCfg.aiApiKey }
          : {}),
      };

      const canvasJson = JSON.stringify({
        handoffKeywords,
        replyMode,
        channelConfigs: {
          ...prevChannelMap,
          [channelKey]: updatedChannelCfg,
        },
      });

      if (existing) {
        const updated = await prisma.chatbotConfig.update({
          where: { id: existing.id },
          data: {
            isActive: aiEnabled,
            isPublished: aiEnabled,
            aiProvider,
            aiModel,
            ...(newApiKey ? { aiApiKey: newApiKey } : {}),
            aiSystemPrompt,
            keywords: handoffKeywords,
            canvasJson,
          },
        });
        return NextResponse.json({
          success: true,
          channelKey,
          config: updated,
        });
      }

      const created = await prisma.chatbotConfig.create({
        data: {
          userId: ownerId,
          name: "AI Live Chat Assistant",
          mode: "AI_CHAT",
          triggerType: "ALL_MESSAGES",
          keywords: handoffKeywords,
          isActive: aiEnabled,
          isPublished: aiEnabled,
          aiProvider,
          aiModel,
          aiApiKey: newApiKey || null,
          aiSystemPrompt,
          canvasJson,
        },
      });

      return NextResponse.json({
        success: true,
        channelKey,
        config: created,
      });
    }

    if (action === "ADD_DOC") {
      const title = String(body?.title || "").trim();
      const category = String(body?.category || "FAQ").toUpperCase();
      const content = String(body?.content || "").trim();

      if (!title || !content) {
        return NextResponse.json(
          { success: false, error: "Title and training content are required" },
          { status: 400 }
        );
      }

      const createdDoc = await prisma.aiKnowledgeBase.create({
        data: {
          userId: ownerId,
          title,
          category,
          content: encodeChannelDocContent(channelKey, content),
          isActive: true,
        },
      });

      return NextResponse.json({
        success: true,
        doc: decodeChannelDoc(createdDoc),
      });
    }

    if (action === "DELETE_DOC") {
      const docId = String(body?.docId || "").trim();
      if (!docId) {
        return NextResponse.json(
          { success: false, error: "docId is required" },
          { status: 400 }
        );
      }

      const existingDoc = await prisma.aiKnowledgeBase.findFirst({
        where: { id: docId, userId: ownerId },
      });

      if (!existingDoc) {
        return NextResponse.json(
          { success: false, error: "Knowledge document not found" },
          { status: 404 }
        );
      }

      await prisma.aiKnowledgeBase.delete({
        where: { id: existingDoc.id },
      });

      return NextResponse.json({ success: true });
    }

    if (action === "TEST_REPLY") {
      const prompt = String(body?.prompt || "").trim();
      if (!prompt) {
        return NextResponse.json(
          { success: false, error: "Please enter a test prompt" },
          { status: 400 }
        );
      }

      const botConfig = await prisma.chatbotConfig.findFirst({
        where: { userId: ownerId, mode: "AI_CHAT" },
        orderBy: { updatedAt: "desc" },
      });

      const parsedMeta = parseMetaJson(botConfig?.canvasJson);
      const perChannel = parsedMeta.channelConfigs?.[channelKey] || {};

      const provider = String(
        perChannel.aiProvider || botConfig?.aiProvider || "OPENAI"
      ).toUpperCase();
      const model =
        perChannel.aiModel ||
        botConfig?.aiModel ||
        (provider === "GEMINI" ? "gemini-2.5-flash" : "gpt-4o-mini");
      const systemPrompt =
        perChannel.aiSystemPrompt ||
        botConfig?.aiSystemPrompt ||
        "Answer strictly using the trained knowledge base for this channel.";
      const replyMode: AiReplyMode =
        body?.replyMode === "TRAINING_FIRST" ||
        perChannel.replyMode === "TRAINING_FIRST"
          ? "TRAINING_FIRST"
          : "STRICT_TRAINING";

      const apiKey =
        perChannel.aiApiKey ||
        botConfig?.aiApiKey ||
        (provider === "GEMINI"
          ? process.env.GEMINI_API_KEY || ""
          : process.env.OPENAI_API_KEY || "");

      if (!apiKey) {
        return NextResponse.json(
          {
            success: false,
            error: `No API key configured for ${provider}. Save an API key in AI settings or set ${
              provider === "GEMINI" ? "GEMINI_API_KEY" : "OPENAI_API_KEY"
            } in .env.`,
          },
          { status: 400 }
        );
      }

      const rawDocs = await prisma.aiKnowledgeBase.findMany({
        where: { userId: ownerId, isActive: true },
        orderBy: { createdAt: "desc" },
      });

      const channelDocs = rawDocs
        .map(decodeChannelDoc)
        .filter(
          (d) =>
            d.channelKey === channelKey ||
            (channelKey === channels[0]?.id &&
              d.channelKey === "DEFAULT_CHANNEL")
        );

      const knowledgeContext = channelDocs
        .map((d) => `[${d.category}] ${d.title}: ${d.content}`)
        .join("\n\n");

      const reply = await generateAiCompletion({
        provider,
        model,
        apiKey,
        systemPrompt,
        knowledgeContext,
        replyMode,
        userPrompt: prompt,
      });

      return NextResponse.json({ success: true, channelKey, reply });
    }

    return NextResponse.json(
      { success: false, error: "Invalid action" },
      { status: 400 }
    );
  } catch (error: any) {
    console.error("[AI Chat Route] Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "AI operation failed" },
      { status: 500 }
    );
  }
}