import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant-auth";

async function generateAiCompletion(params: {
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
    const requestedUserId = searchParams.get("userId");
    const ownerId =
      requestedUserId &&
      requestedUserId !== "ALL" &&
      (tenant.isSuperAdmin || tenant.allowedUserIds?.includes(requestedUserId))
        ? requestedUserId
        : tenant.userId;

    const botConfig = await prisma.chatbotConfig.findFirst({
      where: {
        userId: ownerId,
        mode: "AI_CHAT",
      },
      orderBy: { updatedAt: "desc" },
    });

    const knowledgeDocs = await prisma.aiKnowledgeBase.findMany({
      where: { userId: ownerId },
      orderBy: { createdAt: "desc" },
    });

    const aiLogs = await prisma.aiChatLog.findMany({
      where: { userId: ownerId },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    let handoffKeywords = "agent, human, executive, complaint, call";
    if (botConfig?.keywords) {
      handoffKeywords = botConfig.keywords;
    } else if (botConfig?.canvasJson) {
      try {
        const parsed = JSON.parse(botConfig.canvasJson);
        if (typeof parsed?.handoffKeywords === "string") {
          handoffKeywords = parsed.handoffKeywords;
        }
      } catch {
        // Ignore invalid JSON
      }
    }

    return NextResponse.json({
      success: true,
      aiEnabled: botConfig ? Boolean(botConfig.isActive) : true,
      aiProvider: botConfig?.aiProvider || "OPENAI",
      aiModel: botConfig?.aiModel || "gpt-4o-mini",
      hasSavedApiKey: Boolean(botConfig?.aiApiKey),
      aiSystemPrompt:
        botConfig?.aiSystemPrompt ||
        "You are a helpful WhatsApp business assistant. Reply concisely and accurately using the provided knowledge base. If customer asks for human agent or complaint, mark handoff.",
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
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const action = String(body?.action || "").toUpperCase();
    const requestedUserId = body?.userId;
    const ownerId =
      requestedUserId &&
      requestedUserId !== "ALL" &&
      (tenant.isSuperAdmin || tenant.allowedUserIds?.includes(requestedUserId))
        ? requestedUserId
        : tenant.userId;

    if (action === "SAVE_CONFIG") {
      const aiEnabled =
        typeof body?.aiEnabled === "boolean" ? body.aiEnabled : true;
      const aiProvider = String(body?.aiProvider || "OPENAI").toUpperCase();
      const aiModel = String(
        body?.aiModel ||
          (aiProvider === "GEMINI" ? "gemini-2.5-flash" : "gpt-4o-mini")
      ).trim();
      const aiSystemPrompt = String(body?.aiSystemPrompt || "").trim();
      const handoffKeywords = String(
        body?.handoffKeywords || "agent, human, executive, complaint, call"
      ).trim();
      const newApiKey = body?.aiApiKey ? String(body.aiApiKey).trim() : "";

      const existing = await prisma.chatbotConfig.findFirst({
        where: { userId: ownerId, mode: "AI_CHAT" },
        orderBy: { updatedAt: "desc" },
      });

      const canvasJson = JSON.stringify({ handoffKeywords });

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
        return NextResponse.json({ success: true, config: updated });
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

      return NextResponse.json({ success: true, config: created });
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

      const doc = await prisma.aiKnowledgeBase.create({
        data: {
          userId: ownerId,
          title,
          category,
          content,
          isActive: true,
        },
      });

      return NextResponse.json({ success: true, doc });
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

      const provider = String(botConfig?.aiProvider || "OPENAI").toUpperCase();
      const model =
        botConfig?.aiModel ||
        (provider === "GEMINI" ? "gemini-2.5-flash" : "gpt-4o-mini");
      const systemPrompt =
        botConfig?.aiSystemPrompt ||
        "You are a helpful WhatsApp business assistant.";

      const apiKey =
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

      const docs = await prisma.aiKnowledgeBase.findMany({
        where: { userId: ownerId, isActive: true },
        orderBy: { createdAt: "desc" },
      });

      const knowledgeContext = docs
        .map((d) => `[${d.category}] ${d.title}: ${d.content}`)
        .join("\n\n");

      const reply = await generateAiCompletion({
        provider,
        model,
        apiKey,
        systemPrompt,
        knowledgeContext,
        userPrompt: prompt,
      });

      return NextResponse.json({ success: true, reply });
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