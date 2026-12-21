import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { getTenantContext } from "@/lib/tenant-auth";

export const runtime = "nodejs";

const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2 MB
const MAX_VIDEO_SIZE = 16 * 1024 * 1024; // 16 MB

const IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const VIDEO_MIME_TO_EXT: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
  "video/webm": ".webm",
};

function hasValidImageSignature(buf: Buffer, ext: string): boolean {
  if (ext === ".jpg") {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === ".png") {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (ext === ".gif") {
    const header = buf.subarray(0, 6).toString("ascii");
    return header === "GIF87a" || header === "GIF89a";
  }
  if (ext === ".webp") {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

function hasValidVideoSignature(buf: Buffer, ext: string): boolean {
  if (ext === ".mp4" || ext === ".mov") {
    return buf.length >= 12 && buf.subarray(4, 8).toString("ascii") === "ftyp";
  }
  if (ext === ".webm") {
    return (
      buf.length >= 4 &&
      buf[0] === 0x1a &&
      buf[1] === 0x45 &&
      buf[2] === 0xdf &&
      buf[3] === 0xa3
    );
  }
  return false;
}

function resolvePublicBaseUrl(req: NextRequest): string {
  const envBase = String(
    process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || ""
  )
    .trim()
    .replace(/\/+$/, "");
  if (envBase) return envBase;

  const forwardedHost = String(req.headers.get("x-forwarded-host") || "")
    .split(",")[0]
    .trim();
  const host = forwardedHost || String(req.headers.get("host") || "").trim();
  const forwardedProto = String(req.headers.get("x-forwarded-proto") || "")
    .split(",")[0]
    .trim();
  const proto =
    forwardedProto ||
    (req.nextUrl?.protocol ? req.nextUrl.protocol.replace(":", "") : "https");

  if (host) {
    return `${proto}://${host}`;
  }

  return String(req.nextUrl?.origin || "").replace(/\/+$/, "");
}

export async function POST(req: NextRequest) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Logged-in user session not found." },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const rawFile = formData.get("file");

    if (!rawFile || !(rawFile instanceof File)) {
      return NextResponse.json(
        {
          success: false,
          error: "Please select an image or video file to upload.",
        },
        { status: 400 }
      );
    }

    const mimeType = String(rawFile.type || "").toLowerCase().trim();
    const imageExt = IMAGE_MIME_TO_EXT[mimeType];
    const videoExt = VIDEO_MIME_TO_EXT[mimeType];
    const ext = imageExt || videoExt;
    const mediaType = imageExt ? "image" : videoExt ? "video" : null;

    if (!ext || !mediaType) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Unsupported format. Images: JPG, PNG, WEBP, GIF. Videos: MP4, MOV, WEBM.",
        },
        { status: 400 }
      );
    }

    const maxSize = mediaType === "video" ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;
    if (rawFile.size <= 0 || rawFile.size > maxSize) {
      return NextResponse.json(
        {
          success: false,
          error:
            mediaType === "video"
              ? `Video size must be under ${MAX_VIDEO_SIZE / (1024 * 1024)} MB.`
              : `Image size must be under ${MAX_IMAGE_SIZE / (1024 * 1024)} MB.`,
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await rawFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const isValid =
      mediaType === "video"
        ? hasValidVideoSignature(buffer, ext)
        : hasValidImageSignature(buffer, ext);

    if (!isValid) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid or corrupted ${mediaType} file content.`,
        },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "catalogs");
    await mkdir(uploadDir, { recursive: true });

    const prefix = mediaType === "video" ? "vid" : "prod";
    const uniqueName = `${prefix}_${Date.now()}_${crypto
      .randomBytes(4)
      .toString("hex")}${ext}`;
    const fullPath = path.join(uploadDir, uniqueName);

    await writeFile(fullPath, buffer);

    const publicPath = `/uploads/catalogs/${uniqueName}`;
    const servePath = `/api/uploads/catalogs/${uniqueName}`;
    const baseUrl = resolvePublicBaseUrl(req);
    const absoluteUrl = baseUrl ? `${baseUrl}${servePath}` : servePath;

    return NextResponse.json({
      success: true,
      mediaType,
      url: servePath,
      publicUrl: publicPath,
      absoluteUrl,
      fileName: uniqueName,
      size: rawFile.size,
      mimeType,
      storageWarning:
        "Local disk uploads on ephemeral hosting may not persist across restarts; use S3/R2/Cloudinary for production Meta sync.",
    });
  } catch (error: any) {
    console.error("POST /api/catalogs/upload error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to upload media file.",
      },
      { status: 500 }
    );
  }
}