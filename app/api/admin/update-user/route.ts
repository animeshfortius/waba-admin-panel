import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

const JWT_SECRET =
  process.env.JWT_SECRET || "fortius-super-secret-waba-key-2026";

const ALLOWED_ROLES = [
  "SUPER_ADMIN",
  "WHITE_LABEL_RESELLER",
  "RESELLER",
  "USER",
] as const;

type ActorRole = (typeof ALLOWED_ROLES)[number];

function normalizeRole(rawRole?: string | null): ActorRole {
  const upper = String(rawRole || "USER").toUpperCase().trim();
  if (
    upper === "WHITE_LABEL_RESELLER" ||
    upper === "WHITE_LABEL" ||
    upper === "WHITELABEL"
  ) {
    return "WHITE_LABEL_RESELLER";
  }
  if (upper === "RESELLER") return "RESELLER";
  if (upper === "SUPER_ADMIN" || upper === "ADMIN") return "SUPER_ADMIN";
  return "USER";
}

async function getAuthenticatedActor() {
  const cookieStore = await cookies();
  const token =
    cookieStore.get("token")?.value ||
    cookieStore.get("waba_token")?.value ||
    cookieStore.get("auth_token")?.value;

  if (!token) return null;

  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);
    const actorId = decoded?.userId || decoded?.id || decoded?.sub;
    if (!actorId) return null;

    if (actorId === "emergency-admin-id") {
      return { id: "emergency-admin-id", role: "SUPER_ADMIN" as ActorRole };
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: actorId },
      select: { id: true, role: true },
    });

    if (!dbUser) return null;

    return { id: dbUser.id, role: normalizeRole(dbUser.role) };
  } catch {
    return null;
  }
}

function cleanDomainInput(input?: string | null): string {
  if (!input) return "";
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/^www\./, "");
}

export async function POST(req: Request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const isSuperAdmin = actor.role === "SUPER_ADMIN";
    const isWhiteLabelReseller = actor.role === "WHITE_LABEL_RESELLER";
    const isReseller = actor.role === "RESELLER" || isWhiteLabelReseller;

    if (!isSuperAdmin && !isReseller) {
      return NextResponse.json(
        { success: false, message: "Forbidden" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      userId,
      name,
      username,
      email,
      phone,
      role,
      status,
      expiryDate,
      password,
      whatsappApiEnabled,
      chatbotEnabled,
      secureReporting,
      internationalAccount,
      accountActive,
      broadcastEnabled,
      flowsEnabled,
      liveChatEnabled,
      maxAccountsLimit,
      allowExtraAccountsOverride,
      outboundMessagesEnabled,
      templateSyncEnabled,
      mediaMessagesEnabled,
      autoOptOutEnabled,
      messageTpsLimit,
      dailyMessageLimit,
      bspEmbeddedSignupEnabled,
      bspWebhookVerified,
      bspEnvironment,
      emailLoginAlert,
      emailCreditAlert,
      emailNewUserAlert,
      emailLowBalanceAlert,
      emailDailyReport,
      emailMonthlyReport,
      loginOtpVerification,
      customDomain,
      brandName,
    } = body;

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "User ID is required" },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { id: String(userId) },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        createdById: true,
      },
    });

    if (!existingUser) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    const existingRole = normalizeRole(existingUser.role);

    if (!isSuperAdmin) {
      if (
        existingRole === "SUPER_ADMIN" ||
        existingUser.createdById !== actor.id
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Forbidden: User outside your account scope",
          },
          { status: 403 }
        );
      }
    }

    const updateData: any = {};
    if (name !== undefined) updateData.name = String(name).trim();
    if (username !== undefined) updateData.username = String(username).trim();
    if (email !== undefined) updateData.email = String(email).trim();
    if (phone !== undefined) updateData.phone = String(phone).trim();
    if (expiryDate !== undefined) updateData.expiryDate = expiryDate;

    if (accountActive !== undefined) {
      updateData.accountActive = Boolean(accountActive);
    } else if (status !== undefined) {
      updateData.accountActive =
        String(status).trim().toLowerCase() !== "inactive";
    }

    const effectiveRole =
      role !== undefined ? normalizeRole(role) : existingRole;

    if (role !== undefined) {
      if (!isSuperAdmin && effectiveRole === "SUPER_ADMIN") {
        return NextResponse.json(
          { success: false, message: "Forbidden: Cannot assign SUPER_ADMIN role" },
          { status: 403 }
        );
      }

      if (
        !isSuperAdmin &&
        !isWhiteLabelReseller &&
        effectiveRole === "WHITE_LABEL_RESELLER"
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Forbidden: Standard Reseller cannot assign White-Label Reseller role",
          },
          { status: 403 }
        );
      }

      updateData.role = effectiveRole;
      updateData.isWhiteLabel = effectiveRole === "WHITE_LABEL_RESELLER";
    }

    if (whatsappApiEnabled !== undefined)
      updateData.whatsappApiEnabled = Boolean(whatsappApiEnabled);
    if (chatbotEnabled !== undefined)
      updateData.chatbotEnabled = Boolean(chatbotEnabled);
    if (secureReporting !== undefined)
      updateData.secureReporting = Boolean(secureReporting);
    if (internationalAccount !== undefined)
      updateData.internationalAccount = Boolean(internationalAccount);

    if (broadcastEnabled !== undefined)
      updateData.broadcastEnabled = Boolean(broadcastEnabled);
    if (flowsEnabled !== undefined)
      updateData.flowsEnabled = Boolean(flowsEnabled);
    if (liveChatEnabled !== undefined)
      updateData.liveChatEnabled = Boolean(liveChatEnabled);

    if (outboundMessagesEnabled !== undefined)
      updateData.outboundMessagesEnabled = Boolean(outboundMessagesEnabled);
    if (templateSyncEnabled !== undefined)
      updateData.templateSyncEnabled = Boolean(templateSyncEnabled);
    if (mediaMessagesEnabled !== undefined)
      updateData.mediaMessagesEnabled = Boolean(mediaMessagesEnabled);
    if (autoOptOutEnabled !== undefined)
      updateData.autoOptOutEnabled = Boolean(autoOptOutEnabled);

    if (messageTpsLimit !== undefined) {
      const parsedTps = Number(messageTpsLimit);
      updateData.messageTpsLimit = Number.isFinite(parsedTps)
        ? Math.max(1, Math.min(500, Math.round(parsedTps)))
        : 50;
    }

    if (dailyMessageLimit !== undefined) {
      const parsedDaily = Number(dailyMessageLimit);
      updateData.dailyMessageLimit = Number.isFinite(parsedDaily)
        ? Math.max(0, Math.round(parsedDaily))
        : 0;
    }

    if (maxAccountsLimit !== undefined) {
      const parsedLimit = Number(maxAccountsLimit);
      const safeLimit =
        Number.isFinite(parsedLimit) && parsedLimit >= 3
          ? Math.min(100, Math.round(parsedLimit))
          : 3;

      if (!isSuperAdmin && safeLimit > 3) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Forbidden: Only Super Admin can increase account limit above 3",
          },
          { status: 403 }
        );
      }

      updateData.maxAccountsLimit = safeLimit;
    }

    if (allowExtraAccountsOverride !== undefined) {
      const nextOverride = Boolean(allowExtraAccountsOverride);
      if (!isSuperAdmin && nextOverride) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Forbidden: Only Super Admin can grant extra account override permission",
          },
          { status: 403 }
        );
      }
      updateData.allowExtraAccountsOverride = nextOverride;
    }

    if (bspEmbeddedSignupEnabled !== undefined)
      updateData.bspEmbeddedSignupEnabled = Boolean(bspEmbeddedSignupEnabled);
    if (bspWebhookVerified !== undefined)
      updateData.bspWebhookVerified = Boolean(bspWebhookVerified);
    if (bspEnvironment !== undefined) {
      const envVal = String(bspEnvironment).toUpperCase().trim();
      updateData.bspEnvironment = envVal === "SANDBOX" ? "SANDBOX" : "LIVE";
    }

    if (emailLoginAlert !== undefined)
      updateData.emailLoginAlert = Boolean(emailLoginAlert);
    if (emailCreditAlert !== undefined)
      updateData.emailCreditAlert = Boolean(emailCreditAlert);
    if (emailNewUserAlert !== undefined)
      updateData.emailNewUserAlert = Boolean(emailNewUserAlert);
    if (emailLowBalanceAlert !== undefined)
      updateData.emailLowBalanceAlert = Boolean(emailLowBalanceAlert);
    if (emailDailyReport !== undefined)
      updateData.emailDailyReport = Boolean(emailDailyReport);
    if (emailMonthlyReport !== undefined)
      updateData.emailMonthlyReport = Boolean(emailMonthlyReport);
    if (loginOtpVerification !== undefined)
      updateData.loginOtpVerification = Boolean(loginOtpVerification);

    if (password) {
      updateData.password = await bcrypt.hash(String(password), 10);
    }

    const normalizedDomain = cleanDomainInput(customDomain);
    if (normalizedDomain) {
      if (!isSuperAdmin && !isWhiteLabelReseller) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Forbidden: Standard Reseller cannot configure white-label domains",
          },
          { status: 403 }
        );
      }

      updateData.isWhiteLabel = true;
      if (effectiveRole !== "SUPER_ADMIN") {
        updateData.role = "WHITE_LABEL_RESELLER";
      }
      await prisma.whiteLabelConfig.upsert({
        where: { userId: String(userId) },
        update: {
          domain: normalizedDomain,
          ...(brandName ? { brandName: String(brandName).trim() } : {}),
          isActive: true,
        },
        create: {
          userId: String(userId),
          domain: normalizedDomain,
          brandName:
            String(brandName || "").trim() ||
            name ||
            username ||
            existingUser.name ||
            existingUser.username ||
            normalizedDomain,
          isActive: true,
        },
      });
    }

    const updatedUser = await prisma.user.update({
      where: { id: String(userId) },
      data: updateData,
      include: { whiteLabelConfig: true },
    });

    return NextResponse.json({
      success: true,
      message:
        "User details and WhatsApp settings updated successfully in database!",
      user: updatedUser,
    });
  } catch (error: any) {
    console.error("Error updating user:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}