import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant-auth";

type MediaCategory = "image" | "video" | "document";

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const VIDEO_EXTS = new Set([".mp4", ".webm", ".mov", ".3gp"]);
const DOC_EXTS = new Set([
  ".pdf",
  ".txt",
  ".csv",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
]);

const MAX_SIZE_BY_TYPE: Record<MediaCategory, number> = {
  image: 5 * 1024 * 1024, // 5 MB
  video: 16 * 1024 * 1024, // 16 MB
  document: 100 * 1024 * 1024, // 100 MB
};

function resolveMediaCategory(
  ext: string,
  requestedType?: string | null
): MediaCategory | null {
  if (IMAGE_EXTS.has(ext)) return "image";
  if (VIDEO_EXTS.has(ext)) return "video";
  if (DOC_EXTS.has(ext)) return "document";

  const clean = String(requestedType || "")
    .toLowerCase()
    .trim();
  if (clean === "image" || clean === "video" || clean === "document") {
    return clean;
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext();
    const uid = String(
      (tenant as any)?.userId || (tenant as any)?.id || ""
    ).trim();

    if (!tenant || !uid) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const mediaTypeParam = formData.get("mediaType");
    const wabaParam = formData.get("wabaNumber") || formData.get("wabaId");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "No file provided" },
        { status: 400 }
      );
    }

    const originalName = path.basename(file.name || "upload");
    const ext = path.extname(originalName).toLowerCase();
    const requestedType =
      typeof mediaTypeParam === "string"
        ? mediaTypeParam.toLowerCase().trim()
        : "";

    const resolvedType = resolveMediaCategory(ext, requestedType || null);

    if (!resolvedType) {
      return NextResponse.json(
        {
          success: false,
          error: `Unsupported file type (${ext || "unknown"})`,
        },
        { status: 400 }
      );
    }

    if (
      (requestedType === "image" ||
        requestedType === "video" ||
        requestedType === "document") &&
      (IMAGE_EXTS.has(ext) || VIDEO_EXTS.has(ext) || DOC_EXTS.has(ext)) &&
      requestedType !== resolvedType
    ) {
      return NextResponse.json(
        {
          success: false,
          error: `File extension (${ext}) does not match selected media type (${requestedType}).`,
        },
        { status: 400 }
      );
    }

    const maxBytes = MAX_SIZE_BY_TYPE[resolvedType];
    const maxMb =
      resolvedType === "image" ? 5 : resolvedType === "video" ? 16 : 100;

    if (file.size <= 0 || file.size > maxBytes) {
      return NextResponse.json(
        {
          success: false,
          error: `${resolvedType.toUpperCase()} file size must be between 1 byte and ${maxMb} MB`,
        },
        { status: 400 }
      );
    }

    const safeBase =
      originalName
        .replace(ext, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 50) || "file";
    const uniqueSuffix = crypto.randomBytes(3).toString("hex");
    const storedName = `${Date.now()}_${uniqueSuffix}_${safeBase}${ext}`;

    const uploadDir = path.resolve(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    const targetPath = path.resolve(uploadDir, storedName);
    if (!targetPath.startsWith(uploadDir + path.sep)) {
      return NextResponse.json(
        { success: false, error: "Invalid target path" },
        { status: 400 }
      );
    }

    await writeFile(targetPath, buffer);

    const fileUrl = `/api/uploads/${encodeURIComponent(storedName)}`;
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const wabaNumber =
      typeof wabaParam === "string" && wabaParam.trim()
        ? wabaParam.trim()
        : "All";

    const createdMedia = await prisma.mediaLibrary.create({
      data: {
        userId: uid,
        mediaName: storedName,
        url: fileUrl,
        wabaNumber,
        fileType: resolvedType,
        expiresAt,
      },
    });

    return NextResponse.json({
      success: true,
      id: createdMedia.id,
      url: fileUrl,
      fileName: storedName,
      originalName,
      size: file.size,
      fileType: resolvedType,
      mediaItem: {
        id: createdMedia.id,
        type: resolvedType,
        source: "upload",
        url: fileUrl,
        fileName: originalName || storedName,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Upload failed",
      },
      { status: 500 }
    );
  }
}