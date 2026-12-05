import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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
    }

    // Fallback: agar kisi purane chatMessage ki id se hit ho jaye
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
      });
      if (!msg) {
        return NextResponse.json(
          { success: false, error: "Flow response not found in database" },
          { status: 404 }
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

    // Pretty JSON ensure karein agar valid JSON string ho
    try {
      const parsed = JSON.parse(jsonText);
      jsonText = JSON.stringify(parsed, null, 2);
    } catch {
      // already plain text / JSON string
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