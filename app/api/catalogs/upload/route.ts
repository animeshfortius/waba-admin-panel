import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const rawFile = formData.get("file");

    if (!rawFile || !(rawFile instanceof File)) {
      return NextResponse.json(
        { success: false, error: "Please select an image file to upload." },
        { status: 400 }
      );
    }

    const mimeType = String(rawFile.type || "").toLowerCase().trim();
    const ext = MIME_TO_EXT[mimeType];

    if (!ext) {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported image format. Allowed: JPG, PNG, WEBP, GIF.",
        },
        { status: 400 }
      );
    }

    if (rawFile.size <= 0 || rawFile.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "Image size must be under 2 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await rawFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const uploadDir = path.join(process.cwd(), "public", "uploads", "catalogs");
    await mkdir(uploadDir, { recursive: true });

    const uniqueName = `prod_${Date.now()}_${crypto
      .randomBytes(4)
      .toString("hex")}${ext}`;
    const fullPath = path.join(uploadDir, uniqueName);

    await writeFile(fullPath, buffer);

    const publicPath = `/uploads/catalogs/${uniqueName}`;
    const origin = req.nextUrl?.origin || "";
    const absoluteUrl = origin ? `${origin}${publicPath}` : publicPath;

    return NextResponse.json({
      success: true,
      url: publicPath,
      publicUrl: publicPath,
      absoluteUrl,
      fileName: uniqueName,
      size: rawFile.size,
      mimeType,
    });
  } catch (error: any) {
    console.error("POST /api/catalogs/upload error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to upload product image.",
      },
      { status: 500 }
    );
  }
}