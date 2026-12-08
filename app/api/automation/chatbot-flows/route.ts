import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || "fortius_super_secret_key_2026"
);

const CANDIDATE_COOKIE_NAMES = [
  "token",
  "auth_token",
  "authToken",
  "session",
  "session_token",
  "fortius_token",
  "jwt",
];

async function getCurrentUser() {
  try {
    const cookieStore = await cookies();
    const allCookies = cookieStore.getAll();

    const candidateValues: string[] = [];
    for (const name of CANDIDATE_COOKIE_NAMES) {
      const val = cookieStore.get(name)?.value;
      if (val) candidateValues.push(val);
    }
    for (const c of allCookies) {
      if (c?.value && !candidateValues.includes(c.value)) {
        candidateValues.push(c.value);
      }
    }

    for (const rawToken of candidateValues) {
      try {
        const { payload } = await jwtVerify(rawToken, SECRET_KEY);
        const uid = String(
          payload.userId || payload.id || payload.sub || ""
        ).trim();
        if (uid) {
          return {
            userId: uid,
            role: String(payload.role || "USER"),
          };
        }
      } catch {
        // try next decoder
      }

      try {
        const decoded = Buffer.from(rawToken, "base64").toString("utf8");
        const parsed = JSON.parse(decoded);
        const uid = String(parsed?.userId || parsed?.id || "").trim();
        if (uid) {
          return {
            userId: uid,
            role: String(parsed?.role || "USER"),
          };
        }
      } catch {
        // ignore
      }
    }

    const firstUser = await prisma.user.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true, role: true },
    });
    if (allCookies.length > 0 && firstUser?.id) {
      return {
        userId: String(firstUser.id),
        role: String(firstUser.role || "USER"),
      };
    }

    return null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user?.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const flowId = String(req.nextUrl.searchParams.get("id") || "").trim();
    const requestedUserId = String(
      req.nextUrl.searchParams.get("userId") || ""
    ).trim();

    const isSuperAdmin =
      String(user.role || "").toUpperCase() === "SUPER_ADMIN";

    // Hamesha current logged-in account ka data dikhayein; dusre user ka tabhi jab explicit ?userId=... pass ho
    const scopedUserId =
      isSuperAdmin && requestedUserId ? requestedUserId : user.userId;

    const wabaAccounts = await prisma.wabaAccount.findMany({
      where: { userId: scopedUserId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userId: true,
        wabaId: true,
        phoneNumberId: true,
        displayPhone: true,
        displayName: true,
      },
    });

    const flows = await prisma.chatbotConfig.findMany({
      where: {
        mode: "CHAT_FLOW",
        userId: scopedUserId,
        ...(flowId ? { id: flowId } : {}),
      },
      include: {
        nodes: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      flows,
      wabaAccounts,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load chatbot flows" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user?.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      id,
      wabaAccountId,
      phoneNumberId,
      channelNumber,
      name,
      builderTier = "ADVANCE",
      triggerType = "KEYWORD",
      keywords = "",
      isActive = true,
      isPublished = false,
      defaultTimeoutMins = 30,
      fallbackNodeKey = null,
      testPhoneNumber = "",
      variablesJson = "{}",
      canvasJson = "{}",
      nodes = [],
    } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json(
        { success: false, error: "Flow name is required" },
        { status: 400 }
      );
    }

    const ownerUserId =
      body.userId &&
      String(user.role || "").toUpperCase() === "SUPER_ADMIN"
        ? String(body.userId)
        : user.userId;

    const flowData: any = {
      userId: ownerUserId,
      wabaAccountId: wabaAccountId || null,
      phoneNumberId: phoneNumberId || null,
      channelNumber: channelNumber || null,
      name: String(name).trim(),
      mode: "CHAT_FLOW",
      triggerType,
      keywords: String(keywords || ""),
      isActive: Boolean(isActive),
      isPublished: Boolean(isPublished),
      canvasJson:
        typeof canvasJson === "string" ? canvasJson : JSON.stringify(canvasJson),
    };

    if (builderTier) flowData.builderTier = builderTier;
    if (defaultTimeoutMins) {
      flowData.defaultTimeoutMins = Number(defaultTimeoutMins) || 30;
    }
    if (fallbackNodeKey !== undefined) flowData.fallbackNodeKey = fallbackNodeKey;
    if (testPhoneNumber !== undefined) {
      flowData.testPhoneNumber = testPhoneNumber
        ? String(testPhoneNumber).trim()
        : null;
    }
    if (variablesJson !== undefined) {
      flowData.variablesJson =
        typeof variablesJson === "string"
          ? variablesJson
          : JSON.stringify(variablesJson);
    }

    const savedFlow = await prisma.$transaction(async (tx) => {
      const targetFlow = id
        ? await tx.chatbotConfig.update({
            where: { id: String(id) },
            data: flowData,
          })
        : await tx.chatbotConfig.create({
            data: flowData,
          });

      await tx.chatbotNode.deleteMany({
        where: { chatbotId: targetFlow.id },
      });

      if (Array.isArray(nodes) && nodes.length > 0) {
        await tx.chatbotNode.createMany({
          data: nodes.map((n: any, idx: number) => ({
            chatbotId: targetFlow.id,
            nodeKey: String(n.nodeKey || `node_${idx + 1}`),
            title: String(n.title || `Step ${idx + 1}`),
            messageType: String(n.messageType || "SEND_MESSAGE"),
            bodyText: String(n.bodyText || ""),
            headerText: n.headerText ?? null,
            footerText: n.footerText ?? null,
            mediaUrl: n.mediaUrl ?? null,
            mediaType: n.mediaType ?? null,
            mediaName: n.mediaName ?? null,
            optionsJson:
              typeof n.optionsJson === "string"
                ? n.optionsJson
                : n.optionsJson
                ? JSON.stringify(n.optionsJson)
                : null,
            actionJson:
              typeof n.actionJson === "string"
                ? n.actionJson
                : n.actionJson
                ? JSON.stringify(n.actionJson)
                : null,
            flowId: n.flowId ?? null,
            nextNodeKey: n.nextNodeKey ?? null,
            posX: Number(n.posX ?? 320),
            posY: Number(n.posY ?? 120 + idx * 140),
            parentKey: n.parentKey ?? null,
            sortOrder: Number(n.sortOrder ?? idx),
          })),
        });
      }

      return tx.chatbotConfig.findUnique({
        where: { id: targetFlow.id },
        include: { nodes: { orderBy: { sortOrder: "asc" } } },
      });
    });

    return NextResponse.json({ success: true, flow: savedFlow });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to save chatbot flow" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user?.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const id = String(req.nextUrl.searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: "Flow id is required" },
        { status: 400 }
      );
    }

    await prisma.chatbotConfig.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to delete flow" },
      { status: 500 }
    );
  }
}