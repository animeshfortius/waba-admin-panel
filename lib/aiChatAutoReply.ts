import { prisma } from "@/lib/prisma";
import { consumeServiceReplyQuota } from "@/lib/liveChatService";

async function callProviderCompletion(params: {
  provider: string;
  model: string;
  apiKey: string;
  systemPrompt: string;
  knowledgeContext: string;
  userPrompt: string;
}) {
  const {
    provider,
    model,
    apiKey,
    systemPrompt,
    knowledgeContext,
    userPrompt,
  } = params;

  const combinedSystem = [
    systemPrompt.trim(),
    knowledgeContext.trim()
      ? `\n--- KNOWLEDGE BASE ---\n${knowledgeContext.trim()}`
      : "",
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
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || "Gemini completion failed");
    }

    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: any) => p?.text || "")
        .join("")
        .trim() || "";

    if (!text) throw new Error("Empty response from Gemini");
    return text;
  }

  const resolvedModel = model.trim() || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: resolvedModel,
      temperature: 0.4,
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
    throw new Error(data?.error?.message || "OpenAI completion failed");
  }

  const text = data?.choices?.[0]?.message?.content?.trim() || "";
  if (!text) throw new Error("Empty response from OpenAI");
  return text;
}

export async function handleAiLiveChatReply(params: {
  sessionId: string;
  userId: string;
  phoneNumberId: string;
  wabaId?: string | null;
  accessToken: string;
  customerPhone: string;
  incomingText: string;
}) {
  const {
    sessionId,
    userId,
    phoneNumberId,
    wabaId,
    accessToken,
    customerPhone,
    incomingText,
  } = params;

  const botConfig = await prisma.chatbotConfig.findFirst({
    where: {
      userId,
      mode: "AI_CHAT",
      isActive: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  if (!botConfig) {
    return { handled: false };
  }

  const provider = String(botConfig.aiProvider || "OPENAI").toUpperCase();
  const model =
    botConfig.aiModel ||
    (provider === "GEMINI" ? "gemini-2.5-flash" : "gpt-4o-mini");

  let handoffKeywordsRaw =
    botConfig.keywords || "agent, human, executive, complaint, call";
  if (!botConfig.keywords && botConfig.canvasJson) {
    try {
      const parsed = JSON.parse(botConfig.canvasJson);
      if (typeof parsed?.handoffKeywords === "string") {
        handoffKeywordsRaw = parsed.handoffKeywords;
      }
    } catch {
      // Ignore parse failure
    }
  }

  const handoffList = handoffKeywordsRaw
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);

  const lowerMsg = incomingText.toLowerCase();
  const wantsHandoff = handoffList.some((kw) => lowerMsg.includes(kw));

  if (wantsHandoff) {
    const handoffReply =
      "I am connecting you with a human support agent. Someone from our team will reply shortly.";

    await prisma.chatSession.update({
      where: { id: sessionId },
      data: {
        isBotActive: false,
        aiHandled: true,
      },
    });

    await prisma.aiChatLog.create({
      data: {
        userId,
        chatSessionId: sessionId,
        customerPhone,
        customerMsg: incomingText,
        aiReply: handoffReply,
        provider,
        model,
        handoffToHuman: true,
      },
    });

    return { handled: true, handoff: true };
  }

  const apiKey =
    botConfig.aiApiKey ||
    (provider === "GEMINI"
      ? process.env.GEMINI_API_KEY || ""
      : process.env.OPENAI_API_KEY || "");

  if (!apiKey) {
    return { handled: false };
  }

  const docs = await prisma.aiKnowledgeBase.findMany({
    where: { userId, isActive: true },
    orderBy: { createdAt: "desc" },
  });

  const knowledgeContext = docs
    .map((d) => `[${d.category}] ${d.title}: ${d.content}`)
    .join("\n\n");

  const aiReply = await callProviderCompletion({
    provider,
    model,
    apiKey,
    systemPrompt:
      botConfig.aiSystemPrompt ||
      "You are a helpful WhatsApp business assistant. Reply concisely and accurately using the provided knowledge base.",
    knowledgeContext,
    userPrompt: incomingText,
  });

  const cleanPhoneId = phoneNumberId.replace(/^PHONE_/, "").trim();
  const version = process.env.META_API_VERSION || "v21.0";

  const metaRes = await fetch(
    `https://graph.facebook.com/${version}/${cleanPhoneId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: customerPhone,
        type: "text",
        text: {
          preview_url: false,
          body: aiReply,
        },
      }),
    }
  );

  const metaData = await metaRes.json();
  const wabaMessageId = metaRes.ok ? metaData?.messages?.[0]?.id || null : null;

  const ownerUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { serviceRate: true },
  });

  const quotaRes = await consumeServiceReplyQuota({
    userId,
    wabaId: wabaId || null,
    phoneNumberId: cleanPhoneId,
    serviceRate: ownerUser?.serviceRate ?? 0.155,
  });

  const sentAt = new Date();

  await prisma.chatMessage.create({
    data: {
      chatSessionId: sessionId,
      direction: "OUTBOUND",
      senderType: "AI_BOT",
      senderName: `AI (${provider})`,
      messageBody: aiReply,
      messageType: "text",
      messageCategory: "SERVICE",
      cost: quotaRes.cost,
      status: wabaMessageId ? "SENT" : "FAILED",
      wabaMessageId,
      createdAt: sentAt,
    },
  });

  await prisma.chatSession.update({
    where: { id: sessionId },
    data: {
      aiHandled: true,
      isOverMonthlyQuota: quotaRes.isOverMonthlyQuota,
      lastMessage: aiReply,
      lastMessageAt: sentAt,
    },
  });

  await prisma.aiChatLog.create({
    data: {
      userId,
      chatSessionId: sessionId,
      customerPhone,
      customerMsg: incomingText,
      aiReply,
      provider,
      model,
      handoffToHuman: false,
    },
  });

  return { handled: true, handoff: false, aiReply };
}