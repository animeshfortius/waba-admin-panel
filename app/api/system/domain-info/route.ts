import { NextResponse } from "next/server";
import dns from "dns/promises";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";

const JWT_SECRET =
  process.env.JWT_SECRET || "fortius-super-secret-waba-key-2026";

async function resolveHostIpv4(host?: string | null): Promise<string> {
  const clean = String(host || "")
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .split(":")[0]
    .trim()
    .toLowerCase();

  if (!clean || clean === "localhost" || clean === "127.0.0.1") return "";

  try {
    const result = await dns.lookup(clean, { family: 4 });
    return result?.address || "";
  } catch {
    return "";
  }
}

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

    const userId = await getCurrentUserIdFromCookie();

    let wlConfig: {
      domain: string | null;
      brandName: string | null;
      logoUrl: string | null;
      serverIp: string | null;
      user?: { name: string | null; username: string | null } | null;
    } | null = null;

    if (userId && userId !== "emergency-admin-id") {
      wlConfig = await prisma.whiteLabelConfig.findUnique({
        where: { userId },
        select: {
          domain: true,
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
          domain: true,
          brandName: true,
          logoUrl: true,
          serverIp: true,
          user: { select: { name: true, username: true } },
        },
      });
    }

    const customDomainIp = await resolveHostIpv4(wlConfig?.domain);
    const currentHostIp = await resolveHostIpv4(hostname);
    const dbIp =
      wlConfig?.serverIp && wlConfig.serverIp !== "171.50.181.171"
        ? wlConfig.serverIp.trim()
        : "";

    const finalIp = customDomainIp || currentHostIp || dbIp || "";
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