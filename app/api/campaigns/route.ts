import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

function extractFlowAndCatalogFromTemplate(tpl: any) {
  const buttons = Array.isArray(tpl?.buttons) ? tpl.buttons : [];
  const components = Array.isArray(tpl?.components) ? tpl.components : [];

  const flowBtn = buttons.find((b: any) =>
    ["FLOW", "COMPLETE FLOW"].includes(String(b?.type || b?.sub_type || "").toUpperCase())
  );
  const catalogBtn = buttons.find((b: any) =>
    ["CATALOG", "CATALOGUE", "MPM", "MULTI_PRODUCT"].includes(
      String(b?.type || b?.sub_type || "").toUpperCase()
    )
  );

  const flowId =
    String(flowBtn?.flow_id || flowBtn?.flowId || "").trim() || null;
  const catalogId =
    String(
      catalogBtn?.catalog_id ||
        catalogBtn?.catalogId ||
        tpl?.catalogueConfig?.catalogId ||
        ""
    ).trim() || null;

  const hasFlowButton =
    Boolean(flowId) ||
    JSON.stringify(components).toUpperCase().includes('"TYPE":"FLOW"');
  const hasCatalogButton =
    Boolean(catalogId) ||
    Boolean(catalogBtn) ||
    JSON.stringify(components).toUpperCase().includes('"CATALOG"');

  return { hasFlowButton, flowId, hasCatalogButton, catalogId };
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
    const matchedTemplate = await prisma.whatsAppTemplate.findFirst({
      where: {
        ...ownerWhere,
        name: templateName,
        ...(body?.wabaId ? { wabaId: String(body.wabaId).trim() } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    const tplMeta = extractFlowAndCatalogFromTemplate(matchedTemplate);
    const resolvedFlowId = String(
      body?.flowConfig?.flowId ||
        body?.flowId ||
        tplMeta.flowId ||
        ""
    ).trim();
    const resolvedCatalogId = String(
      body?.catalogueConfig?.catalogId ||
        body?.catalogId ||
        tplMeta.catalogId ||
        ""
    ).trim();

    if (tplMeta.hasFlowButton && !resolvedFlowId) {
      return NextResponse.json(
        { error: "Selected FLOW template requires a valid flowId" },
        { status: 400 }
      );
    }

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
              screenId: body?.flowConfig?.screenId || null,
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