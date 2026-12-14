import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant-auth";

function getFlowResponseDelegate() {
  const p = prisma as any;
  return (
    p.whatsAppFlowResponse ||
    p.whatsappFlowResponse ||
    p.flowResponse ||
    null
  );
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

    if (respModel) {
      record = await respModel.findUnique({
        where: { id: responseId },
      });
      if (
        record?.userId &&
        uid &&
        String(record.userId).trim() !== uid
      ) {
        return NextResponse.json(
          { success: false, error: "Forbidden response access" },
          { status: 403 }
        );
      }
    }

    let jsonText = "";
    if (record) {
      if (record.rawJson) {
        jsonText = String(record.rawJson);
      } else if (record.parsedData) {
        jsonText = JSON.stringify(record.parsedData, null, 2);
      } else {
        jsonText = JSON.stringify(record, null, 2);
      }
    } else {
      const msg = await prisma.chatMessage.findUnique({
        where: { id: responseId },
        include: {
          chatSession: {
            select: { userId: true },
          },
        },
      });
      if (!msg) {
        return NextResponse.json(
          { success: false, error: "Flow response not found in database" },
          { status: 404 }
        );
      }
      if (
        msg.chatSession?.userId &&
        uid &&
        String(msg.chatSession.userId).trim() !== uid
      ) {
        return NextResponse.json(
          { success: false, error: "Forbidden response access" },
          { status: 403 }
        );
      }
      jsonText =
        (msg as any).rawJson ||
        JSON.stringify(
          {
            messageId: msg.id,
            senderPhone: msg.senderName,
            messageBody: msg.messageBody,
            fileName: msg.fileName,
            createdAt: msg.createdAt,
          },
          null,
          2
        );
    }

    try {
      const parsed = JSON.parse(jsonText);
      jsonText = JSON.stringify(parsed, null, 2);
    } catch {
      // keep raw string if not JSON
    }

    const safeFileName = `flow-response-${responseId.slice(-8)}.json`;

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