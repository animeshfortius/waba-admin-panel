import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";
import { isExpiredAfter30Days } from "@/lib/supabaseMediaStorage";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".ogg": "audio/ogg",
  ".opus": "audio/opus",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ messageId: string }> }
) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { messageId } = await context.params;
    const cleanId = String(messageId || "").trim();
    if (!cleanId) {
      return NextResponse.json(
        { success: false, error: "messageId is required" },
        { status: 400 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const msg = await prisma.chatMessage.findFirst({
      where: {
        id: cleanId,
        chatSession: ownerWhere,
      },
      include: {
        chatSession: true,
      },
    });

    if (!msg) {
      return NextResponse.json(
        { success: false, error: "Message not found or access denied" },
        { status: 404 }
      );
    }

    // 30-day automatic expiration policy check
    if (isExpiredAfter30Days(msg.createdAt)) {
      return NextResponse.json(
        {
          success: false,
          error: "Media expired after 30 days retention policy",
        },
        { status: 410 }
      );
    }

    // 1. Check local disk / /tmp if mediaUrl points to a local file or fileName exists
    const rawUrl = String(msg.mediaUrl || "").trim();
    const possibleNames = [
      rawUrl ? path.basename(rawUrl.split("?")[0]) : "",
      msg.fileName ? path.basename(String(msg.fileName)) : "",
    ].filter(Boolean);

    const searchDirs = [
      path.join(process.cwd(), "public", "uploads", "live-chat"),
      path.join(process.cwd(), "public", "uploads"),
      path.join("/tmp", "uploads", "live-chat"),
      path.join("/tmp", "uploads"),
    ];

    for (const fname of possibleNames) {
      for (const dir of searchDirs) {
        const fullPath = path.join(/*turbopackIgnore: true*/ dir, fname);
        if (
          fs.existsSync(/*turbopackIgnore: true*/ fullPath) &&
          fs.statSync(/*turbopackIgnore: true*/ fullPath).isFile()
        ) {
          const buf = fs.readFileSync(/*turbopackIgnore: true*/ fullPath);
          const ext = path.extname(fname).toLowerCase();
          const contentType =
            msg.mimeType || MIME_BY_EXT[ext] || "application/octet-stream";
          return new NextResponse(new Uint8Array(buf), {
            status: 200,
            headers: {
              "Content-Type": contentType,
              "Cache-Control": "private, max-age=3600",
            },
          });
        }
      }
    }

    // 2. If mediaUrl is already a full http/https URL (e.g. Supabase Storage), redirect to it
    if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
      return NextResponse.redirect(rawUrl, { status: 302 });
    }

    return NextResponse.json(
      { success: false, error: "Media file not found on server" },
      { status: 404 }
    );
  } catch (err: any) {
    console.error("[Chat Media Route] Error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load media" },
      { status: 500 }
    );
  }
}