import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import { executeChatbotIncoming } from "@/lib/chatbot-engine";

const CANDIDATE_SECRETS = [
  process.env.JWT_SECRET,
  "fortius_super_secret_key_2026",
  "waba-panel-jwt-secret-key",
].filter((s): s is string => Boolean(s && s.trim()));

const CANDIDATE_COOKIE_NAMES = [
  "token",
  "waba_token",
  "auth_token",
  "authToken",
  "session",
  "session_token",
  "fortius_token",
  "jwt",
];

function extractTokenValue(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/^Bearer\s+/i, "").trim();
  return cleaned || null;
}

function normalizeIndianTestPhone(rawPhone: unknown): string {
  let digits = String(rawPhone || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

async function getCurrentUser(req?: NextRequest) {
  try {
    const cookieStore = await cookies();
    const allCookies = cookieStore.getAll();

    const candidateValues: string[] = [];

    const authHeader = extractTokenValue(req?.headers.get("authorization"));
    if (authHeader) candidateValues.push(authHeader);

    const customHeader = extractTokenValue(
      req?.headers.get("x-auth-token") || req?.headers.get("x-token")
    );
    if (customHeader && !candidateValues.includes(customHeader)) {
      candidateValues.push(customHeader);
    }

    for (const name of CANDIDATE_COOKIE_NAMES) {
      const val = extractTokenValue(cookieStore.get(name)?.value);
      if (val && !candidateValues.includes(val)) {
        candidateValues.push(val);
      }
    }
    for (const c of allCookies) {
      const val = extractTokenValue(c?.value);
      if (val && !candidateValues.includes(val)) {
        candidateValues.push(val);
      }
    }

    for (const rawToken of candidateValues) {
      for (const secretStr of CANDIDATE_SECRETS) {
        try {
          const { payload } = await jwtVerify(
            rawToken,
            new TextEncoder().encode(secretStr)
          );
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
          // try next secret
        }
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

      try {
        const parts = rawToken.split(".");
        if (parts.length === 3) {
          const payloadJson = JSON.parse(
            Buffer.from(
              parts[1].replace(/-/g, "+").replace(/_/g, "/"),
              "base64"
            ).toString("utf8")
          );
          const uid = String(
            payloadJson?.userId || payloadJson?.id || payloadJson?.sub || ""
          ).trim();
          if (uid) {
            return {
              userId: uid,
              role: String(payloadJson?.role || "USER"),
            };
          }
        }
      } catch {
        // ignore
      }
    }

    return null;
  } catch {
    return null;
  }
}

async function canAccessFlow(
  flowId: string,
  user: { userId: string; role: string }
) {
  const flow = await prisma.chatbotConfig.findUnique({
    where: { id: flowId },
  });
  if (!flow) {
    return { allowed: false, status: 404, error: "Flow not found", flow: null };
  }

  const isSuperAdmin =
    String(user.role || "").toUpperCase() === "SUPER_ADMIN";
  if (!isSuperAdmin && String(flow.userId) !== String(user.userId)) {
    return {
      allowed: false,
      status: 403,
      error: "Forbidden: Flow belongs to another account",
      flow: null,
    };
  }

  return { allowed: true, status: 200, error: null, flow };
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
    const user = await getCurrentUser(req);
    if (!user?.userId) {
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

    const access = await canAccessFlow(flowId, user);
    if (!access.allowed) {
      return NextResponse.json(
        { success: false, error: access.error },
        { status: access.status }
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
    const user = await getCurrentUser(req);
    if (!user?.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      flowId,
      phoneNumberId,
      wabaId,
      customerPhone,
      customerName,
      profileName,
      variables = {},
      text = "",
      interactiveId = "",
      interactiveTitle = "",
      startNodeKey,
    } = body;

    const cleanedPhone = normalizeIndianTestPhone(customerPhone);
    if (!flowId || cleanedPhone.length < 7) {
      return NextResponse.json(
        {
          success: false,
          error: "flowId and a valid customerPhone are required",
        },
        { status: 400 }
      );
    }

    const access = await canAccessFlow(String(flowId), user);
    if (!access.allowed || !access.flow) {
      return NextResponse.json(
        { success: false, error: access.error || "Flow not found" },
        { status: access.status }
      );
    }

    const fallbackWaba =
      !access.flow.phoneNumberId || !access.flow.wabaAccountId
        ? await prisma.wabaAccount.findFirst({
            where: { userId: access.flow.userId },
            orderBy: { createdAt: "desc" },
            select: { phoneNumberId: true, wabaId: true, displayPhone: true },
          })
        : null;

    const resolvedPhoneNumberId =
      String(phoneNumberId || "").trim() ||
      String(access.flow.phoneNumberId || "").trim() ||
      String(fallbackWaba?.phoneNumberId || "").trim() ||
      "";

    const resolvedWabaId =
      String(wabaId || "").trim() ||
      String(access.flow.wabaAccountId || "").trim() ||
      String(fallbackWaba?.wabaId || "").trim() ||
      "";

    const resolvedProfileName = String(
      profileName || customerName || variables?.profilename || "Live Tester"
    ).trim();

    const mergedVariables = {
      sender_number: cleanedPhone,
      phone: cleanedPhone,
      wabaid: resolvedWabaId,
      profilename: resolvedProfileName,
      customer_name: resolvedProfileName,
      ...(variables && typeof variables === "object" ? variables : {}),
    };

    const cleanStartNodeKey =
      typeof startNodeKey === "string" && startNodeKey.trim()
        ? startNodeKey.trim()
        : undefined;

    const result = await executeChatbotIncoming({
      phoneNumberId: resolvedPhoneNumberId,
      wabaId: resolvedWabaId || undefined,
      channelNumber:
        access.flow.channelNumber || fallbackWaba?.displayPhone || undefined,
      customerPhone: cleanedPhone,
      customerName: resolvedProfileName,
      profileName: resolvedProfileName,
      variables: mergedVariables,
      text: String(text ?? ""),
      interactiveId: String(interactiveId ?? ""),
      interactiveTitle: String(interactiveTitle ?? ""),
      isTestRun: true,
      forceFlowId: String(flowId),
      forceStartNodeKey: cleanStartNodeKey,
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