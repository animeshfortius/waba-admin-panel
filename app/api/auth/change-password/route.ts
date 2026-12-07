import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { getTenantContext } from "@/lib/tenant-auth";

export async function POST(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const userId = body?.userId;
    const currentPassword = String(body?.currentPassword || "").trim();
    const newPassword = String(body?.newPassword || "").trim();

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Sari fields bharni zaroori hain!" },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "New password kam se kam 6 characters ka hona chahiye!" },
        { status: 400 }
      );
    }

    const targetUserId = userId ? String(userId).trim() : tenant.userId;

    const isAllowedTarget =
      targetUserId === tenant.userId ||
      Boolean(tenant.isSuperAdmin) ||
      Boolean(tenant.allowedUserIds?.includes(targetUserId));

    if (!isAllowedTarget) {
      return NextResponse.json(
        { error: "Access denied for this user account" },
        { status: 403 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!user || !user.password) {
      return NextResponse.json({ error: "User nahi mila!" }, { status: 404 });
    }

    const looksHashed =
      user.password.startsWith("$2a$") ||
      user.password.startsWith("$2b$") ||
      user.password.startsWith("$2y$");

    const isPasswordValid = looksHashed
      ? await bcrypt.compare(currentPassword, user.password)
      : user.password === currentPassword;

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "Current password galat hai!" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    return NextResponse.json({
      success: true,
      message: "Password successfully update ho gaya hai!",
    });
  } catch (error) {
    console.error("Change password error:", error);
    return NextResponse.json(
      { error: "Kuch galat ho gaya, dobara try karein." },
      { status: 500 }
    );
  }
}