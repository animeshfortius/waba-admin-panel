import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import { executeChatbotIncoming } from "@/lib/chatbot-engine";

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || "fortius_super_secret_key_2026"
);

async function hasSessionCookie() {
  try {
    const cookieStore = await cookies();
    const names = [
      "token",
      "auth_token",
      "authToken",
      "session",
      "session_token",
      "fortius_token",
      "jwt",
    ];
    for (const n of names) {
      const val = cookieStore.get(n)?.value;
      if (!val) continue;
      try {
        const { payload } = await jwtVerify(val, SECRET_KEY);
        if (payload?.userId || payload?.id || payload?.sub) return true;
      } catch {
        return true;
      }
    }
    return cookieStore.getAll().length > 0;
  } catch {
    return false;
  }
}

async function getSafeLogs(flowId: string) {
  const dbAny = prisma as any;
  if (!dbAny.chatbotExecutionLog?.findMany) return [];
  try {
    return await dbAny.chatbotExecutionLog.findMany({
      where: { chatbotId: flowId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  try {
    if (!(await hasSessionCookie())) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const flowId = String(req.nextUrl.searchParams.get("flowId") || "").trim();
    if (!flowId) {
      return NextResponse.json(
        { success: false, error: "flowId is required" },
        { status: 400 }
      );
    }

    const logs = await getSafeLogs(flowId);
    return NextResponse.json({ success: true, logs });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to fetch logs" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await hasSessionCookie())) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      flowId,
      phoneNumberId = "test_phone_number_id",
      customerPhone,
      customerName = "Live Tester",
      text = "",
      interactiveId = "",
      interactiveTitle = "",
      startNodeKey,
    } = body;

    if (!flowId || !customerPhone) {
      return NextResponse.json(
        { success: false, error: "flowId and customerPhone are required" },
        { status: 400 }
      );
    }

    const flow = await prisma.chatbotConfig.findUnique({
      where: { id: String(flowId) },
    });
    const resolvedPhoneNumberId =
      phoneNumberId || flow?.phoneNumberId || "test_phone_number_id";

    const result = await executeChatbotIncoming({
      phoneNumberId: resolvedPhoneNumberId,
      customerPhone: String(customerPhone).replace(/\D/g, ""),
      customerName,
      text,
      interactiveId,
      interactiveTitle,
      isTestRun: true,
      forceFlowId: String(flowId),
      forceStartNodeKey: startNodeKey,
    });

    const logs = await getSafeLogs(String(flowId));
    return NextResponse.json({ success: true, result, logs });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Live test failed" },
      { status: 500 }
    );
  }
}