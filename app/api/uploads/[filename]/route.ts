import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

const PUBLIC_IMAGE_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".svg",
]);

const MIME_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".3gp": "video/3gpp",
  ".ogg": "audio/ogg",
  ".opus": "audio/opus",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

function safeDecodeFileName(rawName: string): string {
  try {
    return path.basename(decodeURIComponent(rawName));
  } catch {
    return path.basename(rawName);
  }
}

async function readFromAllowedDirs(safeName: string): Promise<Buffer | null> {
  const baseDirs = [
    path.resolve(process.cwd(), "public", "uploads", "live-chat"),
    path.resolve(process.cwd(), "public", "uploads"),
    path.resolve(process.cwd(), "uploads"),
    path.resolve("/tmp", "uploads", "live-chat"),
    path.resolve("/tmp", "uploads"),
  ];

  for (const dir of baseDirs) {
    const candidatePath = path.resolve(
      /*turbopackIgnore: true*/ dir,
      safeName
    );
    if (!candidatePath.startsWith(dir + path.sep)) {
      continue;
    }
    try {
      const buf = await readFile(
        /*turbopackIgnore: true*/ candidatePath
      );
      if (buf && buf.length > 0) {
        return buf;
      }
    } catch {
      // Try next candidate directory
    }
  }

  return null;
}

async function handleFileRequest(
  request: Request,
  context: { params: Promise<{ filename: string }> },
  isHeadOnly: boolean
) {
  try {
    const { filename } = await context.params;
    const rawName = String(filename || "").trim();
    const safeName = safeDecodeFileName(rawName);

    if (!safeName || safeName === "." || safeName === "..") {
      return NextResponse.json(
        { success: false, error: "Invalid file name" },
        { status: 400 }
      );
    }

    const ext = path.extname(safeName).toLowerCase();
    const isPublicImage = PUBLIC_IMAGE_EXTS.has(ext);

    const nameAndUrlFilters = [
      { mediaName: safeName },
      ...(rawName && rawName !== safeName ? [{ mediaName: rawName }] : []),
      { url: { endsWith: `/uploads/${safeName}` } },
      { url: { endsWith: `/api/uploads/${safeName}` } },
      { url: { endsWith: `/live-chat/${safeName}` } },
      { url: { endsWith: `/${safeName}` } },
    ];

    if (isPublicImage) {
      const mediaRecord = await prisma.mediaLibrary.findFirst({
        where: { OR: nameAndUrlFilters },
        select: { id: true },
      });

      const chatRecord = !mediaRecord
        ? await prisma.chatMessage.findFirst({
            where: {
              OR: [
                { fileName: safeName },
                ...(rawName && rawName !== safeName
                  ? [{ fileName: rawName }]
                  : []),
                { mediaUrl: { endsWith: `/uploads/live-chat/${safeName}` } },
                { mediaUrl: { endsWith: `/uploads/${safeName}` } },
                { mediaUrl: { endsWith: `/api/uploads/${safeName}` } },
                { mediaUrl: { endsWith: `/${safeName}` } },
              ],
            },
            select: { id: true },
          })
        : null;

      const fileBuffer = await readFromAllowedDirs(safeName);
      if (!fileBuffer && !mediaRecord && !chatRecord) {
        return NextResponse.json(
          { success: false, error: "Image not found" },
          { status: 404 }
        );
      }

      if (!fileBuffer) {
        return NextResponse.json(
          { success: false, error: "File not found on server" },
          { status: 404 }
        );
      }

      const contentType = MIME_TYPES[ext] || "application/octet-stream";

      return new NextResponse(isHeadOnly ? null : new Uint8Array(fileBuffer), {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(fileBuffer.length),
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);

    const mediaRecord = await prisma.mediaLibrary.findFirst({
      where: {
        ...ownerWhere,
        OR: nameAndUrlFilters,
      },
      select: { id: true },
    });

    const chatRecord = !mediaRecord
      ? await prisma.chatMessage.findFirst({
          where: {
            OR: [
              { fileName: safeName },
              ...(rawName && rawName !== safeName
                ? [{ fileName: rawName }]
                : []),
              { mediaUrl: { endsWith: `/uploads/live-chat/${safeName}` } },
              { mediaUrl: { endsWith: `/uploads/${safeName}` } },
              { mediaUrl: { endsWith: `/api/uploads/${safeName}` } },
              { mediaUrl: { endsWith: `/${safeName}` } },
            ],
            chatSession: ownerWhere,
          },
          select: { id: true },
        })
      : null;

    if (!mediaRecord && !chatRecord) {
      return NextResponse.json(
        { success: false, error: "File not found or access denied" },
        { status: 404 }
      );
    }

    const fileBuffer = await readFromAllowedDirs(safeName);
    if (!fileBuffer) {
      return NextResponse.json(
        { success: false, error: "File not found on server" },
        { status: 404 }
      );
    }

    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    return new NextResponse(isHeadOnly ? null : new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(fileBuffer.length),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "File not found on server" },
      { status: 404 }
    );
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  return handleFileRequest(request, context, false);
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  return handleFileRequest(request, context, true);
}