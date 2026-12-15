import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant-auth";

function getFlowResponseDelegate() {
  const p = prisma as any;
  return (
    p.whatsAppFlowResponse ||
    p.whatsappFlowResponse ||
    p.flowResponse ||
    p.whatsappFlowSubmission ||
    null
  );
}

function tryParseJson(input: unknown): any {
  if (input === null || input === undefined) return null;
  if (typeof input === "object") return input;
  if (typeof input !== "string") return input;

  let current = input.trim();
  if (!current) return null;

  for (let i = 0; i < 3; i++) {
    try {
      const parsed = JSON.parse(current);
      if (typeof parsed === "string") {
        current = parsed.trim();
        if (!current) return null;
        continue;
      }
      return parsed;
    } catch {
      return current;
    }
  }
  return current;
}

function collectFlatFields(
  source: any,
  target: Record<string, any> = {},
  seen: WeakSet<object> = new WeakSet()
): Record<string, any> {
  if (!source) return target;
  const parsed = typeof source === "string" ? tryParseJson(source) : source;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return target;
  }

  if (seen.has(parsed)) return target;
  seen.add(parsed);

  const nestedKeys = new Set([
    "nfm_reply",
    "response_json",
    "parsedData",
    "fields",
    "values",
    "answers",
    "data",
    "payload",
  ]);

  for (const [k, v] of Object.entries(parsed)) {
    if (v === undefined || v === null) continue;
    if (typeof v === "string") {
      const nested = tryParseJson(v);
      if (nested && typeof nested === "object" && !Array.isArray(nested)) {
        collectFlatFields(nested, target, seen);
      } else {
        target[k] = v;
      }
    } else if (typeof v === "object" && !Array.isArray(v)) {
      if (nestedKeys.has(k)) {
        collectFlatFields(v, target, seen);
      } else {
        target[k] = v;
      }
    } else {
      target[k] = v;
    }
  }

  return target;
}

function safeJsonStringify(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return JSON.stringify({ error: "Unable to serialize payload" }, null, 2);
  }
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const uid = String(
      (tenant as any)?.userId || (tenant as any)?.id || ""
    ).trim();
    const resolvedParams =
      context.params instanceof Promise ? await context.params : context.params;
    const responseId = String(resolvedParams?.id || "").trim();

    if (!responseId) {
      return NextResponse.json(
        { success: false, error: "Response ID is required" },
        { status: 400 }
      );
    }

    const respModel = getFlowResponseDelegate();
    let record: any = null;

    if (respModel?.findUnique) {
      record = await respModel.findUnique({
        where: { id: responseId },
      });
      if (record) {
        const ownerId = String(record?.userId || "").trim();
        if (ownerId && uid && ownerId !== uid) {
          return NextResponse.json(
            { success: false, error: "Forbidden response access" },
            { status: 403 }
          );
        }
      }
    }

    let payloadToExport: any = null;

    if (record) {
      const rawParsed = record.rawJson ? tryParseJson(record.rawJson) : null;
      const parsedFields = record.parsedData
        ? tryParseJson(record.parsedData)
        : null;

      const extractedFields: Record<string, any> = {};
      collectFlatFields(rawParsed ?? {}, extractedFields);
      collectFlatFields(parsedFields ?? {}, extractedFields);

      payloadToExport = {
        responseId: record.id,
        flowId: record.flowId || null,
        metaFlowId: record.metaFlowId || null,
        customerPhone: record.customerPhone || null,
        customerName: record.customerName || null,
        fileName:
          record.fileName ||
          extractedFields.fileName ||
          extractedFields.file_name ||
          null,
        mediaUrl:
          record.mediaUrl ||
          extractedFields.mediaUrl ||
          extractedFields.media_url ||
          extractedFields.url ||
          null,
        createdAt: record.createdAt || null,
        extractedFields,
        parsedData: parsedFields,
        rawPayload: rawParsed ?? record,
      };
    } else {
      const msg = await prisma.chatMessage.findUnique({
        where: { id: responseId },
        include: {
          chatSession: {
            select: { userId: true, customerPhone: true, customerName: true },
          },
        },
      });

      if (!msg) {
        return NextResponse.json(
          { success: false, error: "Flow response not found in database" },
          { status: 404 }
        );
      }

      const sessionOwnerId = String(msg.chatSession?.userId || "").trim();
      if (uid && sessionOwnerId && sessionOwnerId !== uid) {
        return NextResponse.json(
          { success: false, error: "Forbidden response access" },
          { status: 403 }
        );
      }

      const rawMsgJson = (msg as any).rawJson
        ? tryParseJson((msg as any).rawJson)
        : null;
      const bodyJson = msg.messageBody ? tryParseJson(msg.messageBody) : null;

      const extractedFields: Record<string, any> = {};
      collectFlatFields(rawMsgJson ?? {}, extractedFields);
      collectFlatFields(bodyJson ?? {}, extractedFields);

      payloadToExport = {
        messageId: msg.id,
        customerPhone: msg.chatSession?.customerPhone || msg.senderName || null,
        customerName: msg.chatSession?.customerName || msg.senderName || null,
        fileName:
          (msg as any).fileName ||
          extractedFields.fileName ||
          extractedFields.file_name ||
          null,
        mediaUrl:
          (msg as any).mediaUrl ||
          extractedFields.mediaUrl ||
          extractedFields.media_url ||
          extractedFields.url ||
          null,
        createdAt: msg.createdAt,
        extractedFields,
        parsedBody: bodyJson,
        rawPayload: rawMsgJson ?? msg.messageBody,
      };
    }

    const jsonText = safeJsonStringify(payloadToExport);
    const cleanSuffix = responseId.replace(/[^a-zA-Z0-9_-]/g, "").slice(-8);
    const safeFileName = `flow-response-${cleanSuffix || "export"}.json`;

    return new NextResponse(jsonText, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to download JSON response",
      },
      { status: 500 }
    );
  }
}