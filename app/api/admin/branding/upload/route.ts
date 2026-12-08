import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";

const JWT_SECRET =
  process.env.JWT_SECRET || "waba-panel-jwt-secret-key";

const MAX_LOGO_BYTES = 50 * 1024; // 50 KB for branding logo
const MAX_MEDIA_BYTES = 16 * 1024 * 1024; // 16 MB for flow media
const MAX_WIDTH = 180;
const MAX_HEIGHT = 50;

const ALLOWED_LOGO_MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

const ALLOWED_MEDIA_MIME_TO_EXT: Record<string, string> = {
  ...ALLOWED_LOGO_MIME_TO_EXT,
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/3gpp": "3gp",
  "application/pdf": "pdf",
};

async function getAuthenticatedUserId(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const allCookies = cookieStore.getAll();
    const token =
      cookieStore.get("token")?.value ||
      cookieStore.get("waba_token")?.value ||
      cookieStore.get("auth_token")?.value ||
      allCookies.find((c) => /token|auth|session/i.test(c.name) && c.value)?.value;

    if (!token) return null;

    const decoded: any = jwt.verify(token, JWT_SECRET);
    const userId = decoded?.userId || decoded?.id || decoded?.sub;
    if (!userId) return null;

    if (userId === "emergency-admin-id") return "emergency-admin-id";

    const dbUser = await prisma.user.findUnique({
      where: { id: String(userId) },
      select: { id: true },
    });

    return dbUser?.id || String(userId);
  } catch {
    return null;
  }
}

function getPngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  if (buf.toString("ascii", 1, 4) !== "PNG") return null;
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function getJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buf[offset + 1];
    const segLen = buf.readUInt16BE(offset + 2);
    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      return {
        height: buf.readUInt16BE(offset + 5),
        width: buf.readUInt16BE(offset + 7),
      };
    }
    if (segLen < 2) break;
    offset += 2 + segLen;
  }
  return null;
}

function getWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (
    buf.length < 30 ||
    buf.toString("ascii", 0, 4) !== "RIFF" ||
    buf.toString("ascii", 8, 12) !== "WEBP"
  ) {
    return null;
  }
  const chunkType = buf.toString("ascii", 12, 16);
  if (chunkType === "VP8 " && buf.length >= 30) {
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunkType === "VP8L" && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    };
  }
  if (chunkType === "VP8X" && buf.length >= 30) {
    return {
      width: buf.readUIntLE(24, 3) + 1,
      height: buf.readUIntLE(27, 3) + 1,
    };
  }
  return null;
}

function getSvgDimensions(svgText: string): { width: number; height: number } | null {
  const widthMatch = svgText.match(/\bwidth=["']?\s*([\d.]+)(px)?/i);
  const heightMatch = svgText.match(/\bheight=["']?\s*([\d.]+)(px)?/i);
  if (widthMatch && heightMatch) {
    return {
      width: Number(widthMatch[1]),
      height: Number(heightMatch[1]),
    };
  }
  const viewBoxMatch = svgText.match(
    /\bviewBox=["']?\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)/i
  );
  if (viewBoxMatch) {
    return {
      width: Number(viewBoxMatch[1]),
      height: Number(viewBoxMatch[2]),
    };
  }
  return null;
}

function hasUnsafeSvgMarkup(svgText: string): boolean {
  return /<\s*script\b/i.test(svgText) || /\bon[a-z]+\s*=/i.test(svgText);
}

export async function POST(req: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Please log in again" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const formData = await req.formData();
    const file = formData.get("file");
    const scope = String(
      formData.get("scope") || searchParams.get("scope") || "branding"
    ).toLowerCase();

    // Optional direct URL support if passed in formData
    const directUrl = String(formData.get("url") || "").trim();
    if ((!file || !(file instanceof File)) && directUrl) {
      return NextResponse.json({
        success: true,
        url: directUrl,
        logoUrl: directUrl,
        mediaUrl: directUrl,
      });
    }

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "File is required" },
        { status: 400 }
      );
    }

    const isFlowMedia = scope === "flow_media" || scope === "media";
    const allowedMap = isFlowMedia
      ? ALLOWED_MEDIA_MIME_TO_EXT
      : ALLOWED_LOGO_MIME_TO_EXT;

    const ext = allowedMap[file.type];
    if (!ext) {
      return NextResponse.json(
        {
          success: false,
          error: isFlowMedia
            ? "Unsupported file type. Allowed: PNG, JPG, WEBP, GIF, MP4, PDF."
            : "Only PNG, JPG, WEBP, or SVG files are allowed.",
        },
        { status: 400 }
      );
    }

    const maxBytes = isFlowMedia ? MAX_MEDIA_BYTES : MAX_LOGO_BYTES;
    if (file.size > maxBytes) {
      const kb = (file.size / 1024).toFixed(1);
      const maxLabel = isFlowMedia
        ? `${Math.round(maxBytes / (1024 * 1024))} MB`
        : `${Math.round(maxBytes / 1024)} KB`;
      return NextResponse.json(
        {
          success: false,
          error: `File size is ${kb} KB. Maximum allowed size is ${maxLabel}.`,
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let dims: { width: number; height: number } | null = null;
    if (ext === "png") dims = getPngDimensions(buffer);
    else if (ext === "jpg") dims = getJpegDimensions(buffer);
    else if (ext === "webp") dims = getWebpDimensions(buffer);
    else if (ext === "svg") {
      const svgText = buffer.toString("utf8");
      if (hasUnsafeSvgMarkup(svgText)) {
        return NextResponse.json(
          {
            success: false,
            error: "SVG contains disallowed scripts or event handlers.",
          },
          { status: 400 }
        );
      }
      dims = getSvgDimensions(svgText);
    }

    if (!isFlowMedia && dims && (dims.width > MAX_WIDTH || dims.height > MAX_HEIGHT)) {
      return NextResponse.json(
        {
          success: false,
          error: `Logo dimensions are ${dims.width}x${dims.height}px. Maximum allowed is ${MAX_WIDTH}px width and ${MAX_HEIGHT}px height.`,
        },
        { status: 400 }
      );
    }

    if (isFlowMedia) {
      const uploadDir = path.join(process.cwd(), "public", "uploads", "flow-media");
      await mkdir(uploadDir, { recursive: true });
      const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const diskPath = path.join(uploadDir, fileName);
      await writeFile(diskPath, buffer);

      const fileUrl = `/uploads/flow-media/${fileName}`;
      return NextResponse.json({
        success: true,
        url: fileUrl,
        mediaUrl: fileUrl,
        logoUrl: fileUrl,
        width: dims?.width ?? null,
        height: dims?.height ?? null,
        sizeBytes: file.size,
      });
    }

    const mimeForDataUrl =
      file.type || (ext === "svg" ? "image/svg+xml" : `image/${ext}`);
    const dataUrl = `data:${mimeForDataUrl};base64,${buffer.toString("base64")}`;

    return NextResponse.json({
      success: true,
      url: dataUrl,
      logoUrl: dataUrl,
      mediaUrl: dataUrl,
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      sizeBytes: file.size,
    });
  } catch (error: any) {
    console.error("Branding / Media upload error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to process upload",
      },
      { status: 500 }
    );
  }
}