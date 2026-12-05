import fs from "fs";
import path from "path";

export const MEDIA_RETENTION_DAYS = 30;
export const MEDIA_RETENTION_MS = MEDIA_RETENTION_DAYS * 24 * 60 * 60 * 1000;

function getSupabaseConfig() {
  const supabaseUrl = String(
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || ""
  )
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = String(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      ""
  ).trim();
  const bucket = String(process.env.SUPABASE_CHAT_BUCKET || "chat-media").trim();

  return { supabaseUrl, serviceKey, bucket };
}

export function isExpiredAfter30Days(createdAt?: Date | string | null): boolean {
  if (!createdAt) return false;
  const ts = new Date(createdAt).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts > MEDIA_RETENTION_MS;
}

export async function uploadMediaToSupabase(params: {
  objectPath: string;
  buffer: Buffer;
  contentType: string;
}): Promise<string | null> {
  const { supabaseUrl, serviceKey, bucket } = getSupabaseConfig();
  if (!supabaseUrl || !serviceKey || !bucket) {
    return null;
  }

  const cleanObjectPath = params.objectPath.replace(/^\/+/, "");
  const uploadUrl = `${supabaseUrl}/storage/v1/object/${encodeURIComponent(
    bucket
  )}/${cleanObjectPath
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;

  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      "Content-Type": params.contentType || "application/octet-stream",
      "x-upsert": "true",
    },
    body: new Uint8Array(params.buffer),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[Supabase Storage Upload Error]:", res.status, errText);
    return null;
  }

  return `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(
    bucket
  )}/${cleanObjectPath
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

export async function cleanupExpiredMedia30Days(prismaClient: any) {
  const cutoffDate = new Date(Date.now() - MEDIA_RETENTION_MS);
  const { supabaseUrl, serviceKey, bucket } = getSupabaseConfig();

  // 1. Find chat messages older than 30 days that have media
  const expiredMessages = await prismaClient.chatMessage.findMany({
    where: {
      createdAt: { lt: cutoffDate },
      mediaUrl: { not: null },
    },
    select: {
      id: true,
      mediaUrl: true,
      fileName: true,
      createdAt: true,
    },
  });

  const supabasePathsToDelete: string[] = [];

  for (const msg of expiredMessages) {
    const rawUrl = String(msg.mediaUrl || "");

    // Extract Supabase object path if stored in Supabase URL
    const publicPrefix = `/storage/v1/object/public/${bucket}/`;
    const idx = rawUrl.indexOf(publicPrefix);
    if (idx !== -1) {
      const objPath = decodeURIComponent(rawUrl.slice(idx + publicPrefix.length));
      if (objPath) supabasePathsToDelete.push(objPath);
    }

    // Delete local / tmp files if present
    const candidates = [
      rawUrl ? path.basename(rawUrl.split("?")[0]) : "",
      msg.fileName ? path.basename(String(msg.fileName)) : "",
    ].filter(Boolean);

    const dirs = [
      path.join(process.cwd(), "public", "uploads", "live-chat"),
      path.join(process.cwd(), "public", "uploads"),
      path.join("/tmp", "uploads", "live-chat"),
      path.join("/tmp", "uploads"),
    ];

    for (const fname of candidates) {
      for (const dir of dirs) {
        try {
          const full = path.join(/*turbopackIgnore: true*/ dir, fname);
          if (
            fs.existsSync(/*turbopackIgnore: true*/ full) &&
            fs.statSync(/*turbopackIgnore: true*/ full).isFile()
          ) {
            fs.unlinkSync(/*turbopackIgnore: true*/ full);
          }
        } catch {
          // Ignore file removal error
        }
      }
    }
  }

  // 2. Delete from Supabase Storage in batches of 100
  let deletedFromSupabase = 0;
  if (supabaseUrl && serviceKey && supabasePathsToDelete.length > 0) {
    for (let i = 0; i < supabasePathsToDelete.length; i += 100) {
      const chunk = supabasePathsToDelete.slice(i, i + 100);
      const delRes = await fetch(
        `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ prefixes: chunk }),
        }
      );
      if (delRes.ok) {
        deletedFromSupabase += chunk.length;
      }
    }
  }

  // 3. Clear mediaUrl on messages older than 30 days so no 404 link remains
  const updatedDb = await prismaClient.chatMessage.updateMany({
    where: {
      createdAt: { lt: cutoffDate },
      mediaUrl: { not: null },
    },
    data: {
      mediaUrl: null,
    },
  });

  return {
    retentionDays: MEDIA_RETENTION_DAYS,
    cutoffDate,
    matchedExpiredMessages: expiredMessages.length,
    deletedFromSupabase,
    clearedDbRows: updatedDb.count,
  };
}