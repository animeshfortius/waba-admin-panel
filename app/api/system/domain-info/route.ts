import { NextResponse } from "next/server";
import dns from "dns/promises";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";

const JWT_SECRET =
  process.env.JWT_SECRET || "fortius-super-secret-waba-key-2026";

async function getCurrentUserIdFromCookie(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const token =
      cookieStore.get("token")?.value ||
      cookieStore.get("waba_token")?.value ||
      cookieStore.get("auth_token")?.value;

    if (!token) return null;
    const decoded: any = jwt.verify(token, JWT_SECRET);
    return decoded?.userId || decoded?.id || decoded?.sub || null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  try {
    const rawHost =
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      "";
    const hostname = rawHost.split(":")[0].trim().toLowerCase();

    let resolvedIp = "";

    if (hostname && hostname !== "localhost" && hostname !== "127.0.0.1") {
      try {
        const result = await dns.lookup(hostname, { family: 4 });
        resolvedIp = result?.address || "";
      } catch {
        resolvedIp = "";
      }
    }

    const userId = await getCurrentUserIdFromCookie();

    let wlConfig: {
      brandName: string | null;
      logoUrl: string | null;
      serverIp: string | null;
      user?: { name: string | null; username: string | null } | null;
    } | null = null;

    if (userId && userId !== "emergency-admin-id") {
      wlConfig = await prisma.whiteLabelConfig.findUnique({
        where: { userId },
        select: {
          brandName: true,
          logoUrl: true,
          serverIp: true,
          user: { select: { name: true, username: true } },
        },
      });
    }

    if (!wlConfig && hostname) {
      wlConfig = await prisma.whiteLabelConfig.findFirst({
        where: {
          domain: { equals: hostname, mode: "insensitive" },
          isActive: true,
        },
        select: {
          brandName: true,
          logoUrl: true,
          serverIp: true,
          user: { select: { name: true, username: true } },
        },
      });
    }

    const finalIp = resolvedIp || wlConfig?.serverIp || "";
    const brandName =
      wlConfig?.brandName ||
      wlConfig?.user?.name ||
      wlConfig?.user?.username ||
      "";
    const logoUrl = wlConfig?.logoUrl || "";

    return NextResponse.json({
      success: true,
      hostname,
      ip: finalIp,
      brandName,
      logoUrl,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to resolve domain info",
      },
      { status: 500 }
    );
  }
}