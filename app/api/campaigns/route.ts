import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

function parseJsonArray(raw: unknown): any[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function extractFlowAndCatalogFromTemplate(tpl: any) {
  const buttons = parseJsonArray(tpl?.buttons);
  const components = parseJsonArray(tpl?.components);
  const compButtons = components.flatMap((c: any) =>
    c?.type === "BUTTONS" ? parseJsonArray(c?.buttons) : []
  );
  const allButtons = [...buttons, ...compButtons];

  const flowBtn = allButtons.find((b: any) =>
    ["FLOW", "COMPLETE FLOW"].includes(
      String(b?.type || b?.sub_type || "").toUpperCase()
    )
  );
  const catalogBtn = allButtons.find((b: any) =>
    ["CATALOG", "CATALOGUE", "MPM", "MULTI_PRODUCT"].includes(
      String(b?.type || b?.sub_type || "").toUpperCase()
    )
  );

  const flowId =
    String(
      flowBtn?.flow_id ||
        flowBtn?.flowId ||
        flowBtn?.flow_action_payload?.flow_id ||
        tpl?.flowId ||
        ""
    ).trim() || null;

  const navigateScreen =
    String(
      flowBtn?.navigate_screen ||
        flowBtn?.flow_action_payload?.screen ||
        tpl?.flowScreenId ||
        ""
    ).trim() || null;

  const catalogId =
    String(
      catalogBtn?.catalog_id ||
        catalogBtn?.catalogId ||
        tpl?.catalogueConfig?.catalogId ||
        ""
    ).trim() || null;

  const hasFlowButton =
    Boolean(flowId) ||
    Boolean(flowBtn) ||
    JSON.stringify(components).toUpperCase().includes('"TYPE":"FLOW"');

  const hasCatalogButton =
    Boolean(catalogId) ||
    Boolean(catalogBtn) ||
    JSON.stringify(components).toUpperCase().includes('"CATALOG"');

  return {
    hasFlowButton,
    flowId,
    navigateScreen,
    hasCatalogButton,
    catalogId,
  };
}

export async function GET() {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const campaigns = await (prisma as any).campaign.findMany({
      where: ownerWhere,
      orderBy: { id: "desc" },
    });

    return NextResponse.json(campaigns);
  } catch (error: any) {
    console.error("GET /api/campaigns error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch campaigns" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const campaignName = String(body?.name || "").trim();
    const templateName = String(body?.templateName || "").trim();

    if (!campaignName || !templateName) {
      return NextResponse.json(
        { error: "Campaign name and template name are required" },
        { status: 400 }
      );
    }

    const isScheduled = Boolean(body.isScheduled && body.scheduleDate);
    let parsedScheduleDate: Date | null = null;
    if (body.scheduleDate) {
      parsedScheduleDate = new Date(body.scheduleDate);
      if (Number.isNaN(parsedScheduleDate.getTime())) {
        return NextResponse.json(
          { error: "Invalid scheduleDate format" },
          { status: 400 }
        );
      }
    }

    const targetUserId =
      body.userId &&
      (tenant.isSuperAdmin || tenant.allowedUserIds?.includes(body.userId))
        ? body.userId
        : tenant.userId;

    const ownerWhere = getOwnerWhere(tenant);
    const normalizedWabaId = body?.wabaId
      ? String(body.wabaId).replace(/^WABA_/i, "").trim()
      : "";

    const matchedTemplate = await prisma.whatsAppTemplate.findFirst({
      where: {
        ...ownerWhere,
        name: templateName,
        ...(normalizedWabaId
          ? { wabaId: { in: [String(body.wabaId).trim(), normalizedWabaId] } }
          : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    const tplMeta = extractFlowAndCatalogFromTemplate(matchedTemplate);

    let resolvedFlowId = String(
      body?.flowConfig?.flowId ||
        body?.flowId ||
        tplMeta.flowId ||
        ""
    ).trim();

    if (tplMeta.hasFlowButton && !resolvedFlowId && matchedTemplate?.wabaId) {
      const publishedFlow = await prisma.whatsAppFlowRecord.findFirst({
        where: {
          wabaId: matchedTemplate.wabaId,
          status: "PUBLISHED",
          metaFlowId: { not: null },
        },
        orderBy: { updatedAt: "desc" },
        select: { metaFlowId: true },
      });
      resolvedFlowId = String(publishedFlow?.metaFlowId || "").trim();
    }

    const resolvedCatalogId = String(
      body?.catalogueConfig?.catalogId ||
        body?.catalogId ||
        tplMeta.catalogId ||
        ""
    ).trim();

    if (tplMeta.hasCatalogButton && !resolvedCatalogId) {
      return NextResponse.json(
        { error: "Selected CATALOG template requires a valid catalogId" },
        { status: 400 }
      );
    }

    const newCampaign = await (prisma as any).campaign.create({
      data: {
        userId: targetUserId,
        name: campaignName,
        templateName,
        groupName: body.groupName ? String(body.groupName).trim() : null,
        status: isScheduled ? "SCHEDULED" : body.status || "COMPLETED",
        scheduledAt: parsedScheduleDate,
        sentCount: Number(body.sentCount) || 0,
      },
    });

    return NextResponse.json(
      {
        ...newCampaign,
        flowConfig: resolvedFlowId
          ? {
              flowId: resolvedFlowId,
              ctaText: String(body?.flowConfig?.ctaText || "Open Flow").trim(),
              screenId:
                body?.flowConfig?.screenId || tplMeta.navigateScreen || null,
            }
          : null,
        catalogueConfig: resolvedCatalogId
          ? {
              catalogId: resolvedCatalogId,
              productRetailerIds: Array.isArray(
                body?.catalogueConfig?.productRetailerIds
              )
                ? body.catalogueConfig.productRetailerIds
                : [],
            }
          : null,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/campaigns error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create campaign" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }

    const ownerWhere = getOwnerWhere(tenant);
    const existing = await (prisma as any).campaign.findFirst({
      where: { id, ...ownerWhere },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Campaign not found or access denied" },
        { status: 404 }
      );
    }

    await (prisma as any).campaign.delete({
      where: { id: existing.id },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/campaigns error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to delete campaign" },
      { status: 500 }
    );
  }
}