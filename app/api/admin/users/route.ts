import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import {
  getCreatorBrandingDefaults,
  computeExpiryDateFromMonths,
} from "@/lib/brandingDefaults";

const JWT_SECRET =
  process.env.JWT_SECRET || "fortius-super-secret-waba-key-2026";

const ALLOWED_ROLES = [
  "SUPER_ADMIN",
  "WHITE_LABEL_RESELLER",
  "RESELLER",
  "USER",
] as const;

function generateLiveApiKey() {
  return "ft_live_" + crypto.randomBytes(24).toString("hex");
}

function normalizeRole(
  rawRole?: string | null
): (typeof ALLOWED_ROLES)[number] {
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
    const actorId = decoded.userId || decoded.id || decoded.sub;
    if (!actorId) return null;

    if (actorId === "emergency-admin-id") {
      return {
        id: "emergency-admin-id",
        role: "SUPER_ADMIN" as const,
        whiteLabelConfig: null,
      };
    }

    const user = await prisma.user.findUnique({
      where: { id: actorId },
      select: {
        id: true,
        role: true,
        isWhiteLabel: true,
        whiteLabelConfig: true,
      },
    });

    if (!user) return null;

    const normalized = normalizeRole(user.role);
    const effectiveRole =
      normalized === "RESELLER" && user.isWhiteLabel
        ? "WHITE_LABEL_RESELLER"
        : normalized;

    return {
      id: user.id,
      role: effectiveRole,
      whiteLabelConfig: user.whiteLabelConfig,
    };
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  try {
    const actor = await getAuthenticatedActor();

    if (!actor) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (actor.role === "USER") {
      return NextResponse.json(
        { success: false, error: "Forbidden: Users cannot access user list" },
        { status: 403 }
      );
    }

    const isSuperAdmin = actor.role === "SUPER_ADMIN";
    const { searchParams } = new URL(req.url);
    const search = String(searchParams.get("search") || "").trim();

    const scopeWhere: Prisma.UserWhereInput = isSuperAdmin
      ? {}
      : {
          AND: [
            { createdById: actor.id },
            { role: { not: Role.SUPER_ADMIN } },
          ],
        };

    const searchWhere: Prisma.UserWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { username: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { phone: { contains: search } },
          ],
        }
      : {};

    const users = await prisma.user.findMany({
      where: {
        ...scopeWhere,
        ...searchWhere,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        phone: true,
        apiKey: true,
        role: true,
        isWhiteLabel: true,
        expiryDate: true,
        walletBalance: true,
        actualBalance: true,
        virtualBalance: true,
        perMsgRate: true,
        utilityRate: true,
        serviceRate: true,
        authRate: true,
        whatsappApiEnabled: true,
        chatbotEnabled: true,
        secureReporting: true,
        internationalAccount: true,
        createdById: true,
        createdAt: true,
        createdBy: isSuperAdmin
          ? {
              select: { id: true, name: true, username: true, role: true },
            }
          : false,
        whiteLabelConfig: true,
      },
    });

    const filteredUsers = isSuperAdmin
      ? users
      : users.filter(
          (u: any) =>
            String(u?.role || "").trim().toUpperCase() !== "SUPER_ADMIN"
        );

    const hydratedUsers = await Promise.all(
      filteredUsers.map(async (u: any) => {
        if (u.apiKey) return u;
        const generatedKey = generateLiveApiKey();
        await prisma.user.update({
          where: { id: u.id },
          data: { apiKey: generatedKey },
        });
        return { ...u, apiKey: generatedKey };
      })
    );

    return NextResponse.json(
      { success: true, users: hydratedUsers },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error fetching users:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getAuthenticatedActor();

    if (!actor) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (actor.role === "USER") {
      return NextResponse.json(
        { success: false, error: "Forbidden: Users cannot create accounts" },
        { status: 403 }
      );
    }

    const isSuperAdmin = actor.role === "SUPER_ADMIN";
    const isWhiteLabelReseller = actor.role === "WHITE_LABEL_RESELLER";
    const isReseller = actor.role === "RESELLER" || isWhiteLabelReseller;

    if (isWhiteLabelReseller) {
      const cfg = actor.whiteLabelConfig;
      const hasDomain = Boolean(String(cfg?.domain || "").trim());
      const sslActive =
        String(cfg?.sslStatus || "").trim().toUpperCase() === "ACTIVE";
      const isConfigActive = Boolean(cfg?.isActive);

      if (!hasDomain || !sslActive || !isConfigActive) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Complete your Domain & SSL setup (active domain + ACTIVE SSL) before creating user accounts.",
          },
          { status: 400 }
        );
      }
    }

    const body = await req.json();
    const {
      username,
      name,
      email,
      password,
      role,
      phone,
      expiryDate,
      createdById,
      customDomain,
      brandName,
    } = body;

    const finalUsername = String(username || name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!finalUsername || !cleanEmail || !password) {
      return NextResponse.json(
        {
          success: false,
          error: "Username, email, and password are required",
        },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: cleanEmail }, { username: finalUsername }],
      },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          error: "User with this email or username already exists",
        },
        { status: 400 }
      );
    }

    const assignedRole = normalizeRole(role);

    if (isReseller && assignedRole === "SUPER_ADMIN") {
      return NextResponse.json(
        { success: false, error: "Forbidden role assignment" },
        { status: 403 }
      );
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const apiKey = generateLiveApiKey();
    const isWhiteLabel = assignedRole === "WHITE_LABEL_RESELLER";

    let parentId: string | null = null;
    if (isReseller) {
      parentId = actor.id;
    } else if (isSuperAdmin) {
      if (createdById) {
        parentId = String(createdById);
      } else if (actor.id !== "emergency-admin-id") {
        parentId = actor.id;
      } else {
        const superAdmin = await prisma.user.findFirst({
          where: { role: Role.SUPER_ADMIN },
          select: { id: true },
        });
        parentId = superAdmin?.id || null;
      }
    }

    const defaults = await getCreatorBrandingDefaults(
      parentId || (actor.id !== "emergency-admin-id" ? actor.id : null)
    );

    const initialWalletBalance = defaults.defaultWalletBalance;
    const isCreatedReseller =
      assignedRole === "RESELLER" || assignedRole === "WHITE_LABEL_RESELLER";

    const resolvedExpiryDate =
      expiryDate && String(expiryDate).trim()
        ? String(expiryDate).trim()
        : defaults.defaultValidityMonths
        ? computeExpiryDateFromMonths(defaults.defaultValidityMonths)
        : null;

    const cleanDomain = String(customDomain || "")
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "")
      .replace(/^www\./, "");

    const cleanBrandName = String(brandName || "").trim();

    const newUser = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          username: finalUsername,
          name: String(name || finalUsername).trim(),
          email: cleanEmail,
          password: hashedPassword,
          apiKey,
          role: assignedRole as Role,
          isWhiteLabel,
          phone: phone ? String(phone).trim() : "",
          expiryDate: resolvedExpiryDate,
          createdById: parentId,
          walletBalance: initialWalletBalance,
          actualBalance: initialWalletBalance,
          virtualBalance: isCreatedReseller ? initialWalletBalance : 0,
        },
      });

      if (initialWalletBalance > 0) {
        await tx.walletTransaction.create({
          data: {
            userId: created.id,
            amount: initialWalletBalance,
            type: "Default Opening Balance",
            balanceType: isCreatedReseller ? "BOTH" : "ACTUAL",
            description: `Default wallet balance ₹${initialWalletBalance} credited on account creation`,
          },
        });
      }

      if (isWhiteLabel && cleanDomain) {
        await tx.whiteLabelConfig.create({
          data: {
            userId: created.id,
            domain: cleanDomain,
            brandName: cleanBrandName || created.name || finalUsername,
            supportEmail: cleanEmail,
            supportPhone: phone ? String(phone).trim() : null,
            sslStatus: "PENDING",
            isActive: true,
          },
        });
      }

      return created;
    });

    return NextResponse.json({
      success: true,
      message: "User created successfully",
      user: {
        id: newUser.id,
        username: newUser.username,
        name: newUser.name,
        email: newUser.email,
        apiKey: newUser.apiKey,
        role: newUser.role,
        isWhiteLabel: newUser.isWhiteLabel,
        walletBalance: newUser.walletBalance,
        expiryDate: newUser.expiryDate,
      },
    });
  } catch (error: any) {
    console.error("Error creating user:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}