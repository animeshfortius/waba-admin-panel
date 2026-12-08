import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";

const JWT_SECRET =
  process.env.JWT_SECRET || "waba-panel-jwt-secret-key";

const MAX_FILE_BYTES = 50 * 1024; // 50 KB
const MAX_WIDTH = 180;
const MAX_HEIGHT = 50;

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

async function isAuthorizedBrandingActor() {
  try {
    const cookieStore = await cookies();
    const token =
      cookieStore.get("token")?.value ||
      cookieStore.get("waba_token")?.value ||
      cookieStore.get("auth_token")?.value;

    if (!token) return false;
    const decoded: any = jwt.verify(token, JWT_SECRET);
    const userId = decoded?.userId || decoded?.id || decoded?.sub;
    if (!userId) return false;

    if (userId === "emergency-admin-id") return true;

    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    const role = String(dbUser?.role || "").trim().toUpperCase();
    return (
      role === "SUPER_ADMIN" ||
      role === "ADMIN" ||
      role === "WHITE_LABEL_RESELLER" ||
      role === "RESELLER"
    );
  } catch {
    return false;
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
    const allowed = await isAuthorizedBrandingActor();
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Unauthorized upload" },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "Logo file is required" },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME_TO_EXT[file.type];
    if (!ext) {
      return NextResponse.json(
        {
          success: false,
          error: "Only PNG, JPG, WEBP, or SVG files are allowed.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      const kb = (file.size / 1024).toFixed(1);
      return NextResponse.json(
        {
          success: false,
          error: `Logo size is ${kb} KB. Maximum allowed size is 50 KB.`,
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

    if (dims && (dims.width > MAX_WIDTH || dims.height > MAX_HEIGHT)) {
      return NextResponse.json(
        {
          success: false,
          error: `Logo dimensions are ${dims.width}x${dims.height}px. Maximum allowed is ${MAX_WIDTH}px width and ${MAX_HEIGHT}px height.`,
        },
        { status: 400 }
      );
    }

    const mimeForDataUrl =
      file.type || (ext === "svg" ? "image/svg+xml" : `image/${ext}`);
    const dataUrl = `data:${mimeForDataUrl};base64,${buffer.toString("base64")}`;

    return NextResponse.json({
      success: true,
      url: dataUrl,
      logoUrl: dataUrl,
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      sizeBytes: file.size,
    });
  } catch (error: any) {
    console.error("Branding logo upload error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to process logo",
      },
      { status: 500 }
    );
  }
}