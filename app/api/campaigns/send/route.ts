import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveCategoryRate } from "@/lib/billingDeduction";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

const GRAPH_VERSION =
  process.env.META_GRAPH_API_VERSION?.trim() || "v27.0";

function parseScheduleDateIST(rawDate: string): Date {
  const trimmed = String(rawDate || "").trim();
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  if (
    !hasTimezone &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(trimmed)
  ) {
    const withSeconds = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
    return new Date(`${withSeconds}+05:30`);
  }
  return new Date(trimmed);
}

function normalizeRecipientNumber(rawNumber: unknown): string {
  let formattedNumber = String(rawNumber ?? "").replace(/\D/g, "");
  if (formattedNumber.length === 10) {
    formattedNumber = `91${formattedNumber}`;
  }
  return formattedNumber;
}

function isHttpUrl(val: unknown): val is string {
  return typeof val === "string" && val.trim().startsWith("http");
}

function normalizeMpmSections(
  rawSections: unknown
): Array<{ title: string; product_retailer_ids: string[] }> {
  if (!Array.isArray(rawSections)) return [];
  const normalized: Array<{ title: string; product_retailer_ids: string[] }> =
    [];

  for (const sec of rawSections) {
    if (!sec || typeof sec !== "object") continue;
    const record = sec as {
      title?: unknown;
      product_retailer_ids?: unknown;
      productRetailerIds?: unknown;
    };
    const title = String(record.title || "").trim();
    const rawIds: unknown[] = Array.isArray(record.product_retailer_ids)
      ? record.product_retailer_ids
      : Array.isArray(record.productRetailerIds)
        ? record.productRetailerIds
        : [];

    const ids: string[] = Array.from(
      new Set<string>(
        rawIds
          .map((id) => String(id ?? "").trim())
          .filter((id): id is string => id.length > 0)
      )
    );

    if (title && ids.length > 0) {
      normalized.push({ title, product_retailer_ids: ids });
    }
  }

  return normalized;
}

function parseTemplateButtons(dbTemplate: any): any[] {
  const rawButtons = dbTemplate?.buttons;
  if (Array.isArray(rawButtons)) return rawButtons;
  if (typeof rawButtons === "string" && rawButtons.trim()) {
    try {
      const maybe = JSON.parse(rawButtons);
      if (Array.isArray(maybe)) return maybe;
    } catch {
      return [];
    }
  }
  return [];
}

function extractCatalogButtonInfo(dbTemplate: any): {
  isCatalog: boolean;
  isMpm: boolean;
  buttonIndex: string;
  thumbnailRetailerId?: string;
  catalogId?: string;
} {
  const parsedButtons = parseTemplateButtons(dbTemplate);

  const catalogBtnIndex = parsedButtons.findIndex((b) => {
    const t = String(b?.type || b?.sub_type || "").toUpperCase();
    return t === "CATALOG" || t === "MPM";
  });
  const catalogBtn =
    catalogBtnIndex >= 0 ? parsedButtons[catalogBtnIndex] : null;

  const subTypeText = String(
    dbTemplate?.subType || dbTemplate?.sub_type || ""
  ).toUpperCase();

  const isMpm =
    String(catalogBtn?.type || "").toUpperCase() === "MPM" ||
    subTypeText.includes("MPM") ||
    subTypeText.includes("MULTI-PRODUCT");

  const isCatalog =
    Boolean(catalogBtn) || subTypeText.includes("CATALOG") || isMpm;

  const buttonIndex = String(
    catalogBtn?.index ?? (catalogBtnIndex >= 0 ? catalogBtnIndex : 0)
  );

  const thumbnailRetailerId =
    String(
      dbTemplate?.catalogueConfig?.productRetailerIds?.[0] ||
        dbTemplate?.productRetailerId ||
        ""
    ).trim() || undefined;

  const catalogId =
    String(
      dbTemplate?.catalogueConfig?.catalogId ||
        dbTemplate?.catalogId ||
        catalogBtn?.catalog_id ||
        ""
    ).trim() || undefined;

  return { isCatalog, isMpm, buttonIndex, thumbnailRetailerId, catalogId };
}

function extractFlowButtonInfo(dbTemplate: any): {
  isFlow: boolean;
  buttonIndex: string;
  flowId?: string;
  navigateScreen?: string;
} {
  const parsedButtons = parseTemplateButtons(dbTemplate);
  const flowBtnIndex = parsedButtons.findIndex((b) => {
    const t = String(b?.type || b?.sub_type || "").toUpperCase();
    return t === "FLOW" || t === "COMPLETE FLOW";
  });
  const flowBtn = flowBtnIndex >= 0 ? parsedButtons[flowBtnIndex] : null;

  const components = Array.isArray(dbTemplate?.components)
    ? dbTemplate.components
    : [];
  const compButtons = components.flatMap((c: any) =>
    c?.type === "BUTTONS" && Array.isArray(c?.buttons) ? c.buttons : []
  );
  const compFlowBtn = compButtons.find((b: any) =>
    ["FLOW", "COMPLETE FLOW"].includes(
      String(b?.type || b?.sub_type || "").toUpperCase()
    )
  );

  const compBlob = JSON.stringify(components).toUpperCase();
  const subTypeText = String(
    dbTemplate?.subType || dbTemplate?.sub_type || ""
  ).toUpperCase();

  const isFlow =
    Boolean(flowBtn || compFlowBtn) ||
    subTypeText.includes("FLOW") ||
    compBlob.includes('"TYPE":"FLOW"');

  const buttonIndex = String(
    flowBtn?.index ??
      compFlowBtn?.index ??
      (flowBtnIndex >= 0 ? flowBtnIndex : 0)
  );

  const flowId =
    String(
      flowBtn?.flow_id ||
        flowBtn?.flowId ||
        flowBtn?.flow_action_payload?.flow_id ||
        compFlowBtn?.flow_id ||
        compFlowBtn?.flowId ||
        compFlowBtn?.flow_action_payload?.flow_id ||
        dbTemplate?.flowId ||
        ""
    ).trim() || undefined;

  const navigateScreen =
    String(
      flowBtn?.navigate_screen ||
        flowBtn?.flow_action_payload?.screen ||
        compFlowBtn?.navigate_screen ||
        compFlowBtn?.flow_action_payload?.screen ||
        dbTemplate?.flowScreenId ||
        ""
    ).trim() || undefined;

  return { isFlow, buttonIndex, flowId, navigateScreen };
}

export async function POST(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const body = await req.json();
    const {
      campaignName,
      wabaId,
      phoneNumberId,
      numbers,
      templateName,
      language,
      templateType,
      variables,
      headerMediaUrl,
      catalogProductId,
      retailerId,
      metaCatalogId,
      catalogId,
      mpmSections,
      flowId,
      flowToken,
      flowActionPayload,
      flowScreenId,
      flowButtonIndex,
      isScheduled,
      scheduleDate,
      userId,
    } = body;

    const identifier = String(phoneNumberId || wabaId || "").trim();
    const normalizedNumbers: string[] = Array.isArray(numbers)
      ? Array.from(
          new Set<string>(
            numbers
              .map((n) => normalizeRecipientNumber(n))
              .filter((n): n is string => n.length > 0)
          )
        )
      : [];

    if (!identifier || normalizedNumbers.length === 0 || !templateName) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Missing required campaign fields (WABA, valid Numbers, or Template).",
        },
        { status: 400 }
      );
    }

    const wabaAccount = await prisma.wabaAccount.findFirst({
      where: {
        ...ownerWhere,
        OR: [
          { wabaId: identifier },
          { phoneNumberId: identifier },
          { phoneNumberId: `PHONE_${identifier}` },
          { displayPhone: identifier },
          { id: identifier },
        ],
      },
    });

    const resolvedToken = String(wabaAccount?.accessToken || "").trim();

    if (!wabaAccount || !resolvedToken || !wabaAccount.phoneNumberId) {
      return NextResponse.json(
        {
          success: false,
          error:
            "WABA Phone Number ID or Access Token not found in your account scope.",
        },
        { status: 404 }
      );
    }

    const ownerUserId =
      userId &&
      (tenant.isSuperAdmin || (tenant.allowedUserIds ?? []).includes(userId))
        ? userId
        : wabaAccount.userId || tenant.userId;

    const cleanPhoneId = wabaAccount.phoneNumberId.replace("PHONE_", "").trim();
    const actualWabaId = wabaAccount.wabaId;
    const channelNumber = wabaAccount.displayPhone || actualWabaId;

    const dbTemplate =
      (actualWabaId || identifier
        ? await prisma.whatsAppTemplate.findFirst({
            where: {
              name: templateName,
              wabaId: {
                in: [actualWabaId, identifier].filter(Boolean) as string[],
              },
            },
          })
        : null) ||
      (await prisma.whatsAppTemplate.findFirst({
        where: {
          name: templateName,
          userId: ownerUserId,
        },
      }));

    const ownerUser = await prisma.user.findUnique({
      where: { id: ownerUserId },
      select: {
        perMsgRate: true,
        utilityRate: true,
        serviceRate: true,
        authRate: true,
      },
    });

    const estimatedCost = ownerUser
      ? resolveCategoryRate(ownerUser, dbTemplate?.category)
      : dbTemplate?.category === "MARKETING"
        ? 0.8046
        : 0.155;

    const requestedKind = String(templateType || "").toUpperCase();
    const buttonInfo = extractCatalogButtonInfo(dbTemplate);
    const flowInfo = extractFlowButtonInfo(dbTemplate);

    const isMpm = requestedKind === "MPM" || buttonInfo.isMpm;
    const isCatalog =
      requestedKind === "CATALOG" ||
      requestedKind === "CATALOGUE" ||
      buttonInfo.isCatalog ||
      isMpm;
    const isFlow =
      !isCatalog &&
      (requestedKind === "FLOW" ||
        requestedKind === "FLOWS" ||
        flowInfo.isFlow);

    const buttonIndex = buttonInfo.buttonIndex;
    const resolvedFlowButtonIndex = String(
      flowButtonIndex ?? flowInfo.buttonIndex ?? 0
    );
    const resolvedFlowId = String(flowId || flowInfo.flowId || "").trim();

    const resolvedCatalogId = String(
      metaCatalogId || catalogId || buttonInfo.catalogId || ""
    ).trim();

    const resolvedThumbnailSku = String(
      catalogProductId || retailerId || buttonInfo.thumbnailRetailerId || ""
    ).trim();

    const normalizedSections = normalizeMpmSections(mpmSections);

    const resolvedFlowScreen = String(
      flowScreenId ||
        flowActionPayload?.screen ||
        flowInfo.navigateScreen ||
        ""
    ).trim();

    const resolvedFlowActionData =
      flowActionPayload &&
      typeof flowActionPayload === "object" &&
      flowActionPayload.data &&
      typeof flowActionPayload.data === "object" &&
      Object.keys(flowActionPayload.data).length > 0
        ? flowActionPayload.data
        : undefined;

    if (isCatalog && !isMpm && !resolvedThumbnailSku) {
      return NextResponse.json(
        {
          success: false,
          error:
            "A valid synced product SKU (retailer_id) is required for CATALOG campaigns.",
        },
        { status: 400 }
      );
    }

    if (isMpm && (!resolvedCatalogId || normalizedSections.length === 0)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "MPM campaigns require a valid catalogId and at least one section with product_retailer_ids.",
        },
        { status: 400 }
      );
    }

    if (isScheduled && scheduleDate) {
      const scheduledAtDate = parseScheduleDateIST(scheduleDate);
      if (Number.isNaN(scheduledAtDate.getTime())) {
        return NextResponse.json(
          { success: false, error: "Invalid scheduleDate format." },
          { status: 400 }
        );
      }

      let scheduledCount = 0;

      for (const formattedNumber of normalizedNumbers) {
        await prisma.campaignLog.create({
          data: {
            userId: ownerUserId,
            campaignName: campaignName || `Campaign_${templateName}`,
            templateName,
            channel: channelNumber,
            recipient: formattedNumber,
            status: "SCHEDULED",
            messageId: null,
            cost: 0,
            errorDetails: `Scheduled for ${scheduledAtDate.toISOString()}`,
            sentAt: scheduledAtDate,
            deliveredAt: null,
            readAt: null,
          },
        });
        scheduledCount++;
      }

      return NextResponse.json({
        success: true,
        scheduled: true,
        scheduledCount,
        scheduledFor: scheduledAtDate.toISOString(),
        estimatedUnitRate: estimatedCost,
        message: `Campaign "${campaignName}" scheduled for ${scheduledAtDate.toLocaleString(
          "en-IN",
          { timeZone: "Asia/Kolkata" }
        )} (${scheduledCount} recipients). Billing applies on delivery.`,
      });
    }

    const cleanVariables = Array.isArray(variables)
      ? variables.filter((v) => v !== undefined && v !== null)
      : [];

    const headerType = (dbTemplate as any)?.headerType?.toUpperCase() || "NONE";

    const hasMediaHeader =
      !isCatalog &&
      (headerType === "IMAGE" ||
        headerType === "VIDEO" ||
        headerType === "DOCUMENT");

    let mediaPayloadParam: any = null;

    if (hasMediaHeader) {
      const mediaKey =
        headerType === "VIDEO"
          ? "video"
          : headerType === "DOCUMENT"
            ? "document"
            : "image";

      const rawMediaValue = isHttpUrl(headerMediaUrl)
        ? headerMediaUrl.trim()
        : isHttpUrl((dbTemplate as any)?.headerMediaUrl)
          ? String((dbTemplate as any).headerMediaUrl).trim()
          : typeof headerMediaUrl === "string" &&
              /^\d+$/.test(headerMediaUrl.trim())
            ? headerMediaUrl.trim()
            : null;

      if (rawMediaValue && /^\d+$/.test(rawMediaValue)) {
        mediaPayloadParam = {
          type: mediaKey,
          [mediaKey]: { id: rawMediaValue },
        };
      } else {
        const finalUrl =
          rawMediaValue ||
          (headerType === "VIDEO"
            ? "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
            : headerType === "DOCUMENT"
              ? "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"
              : "https://images.unsplash.com/photo-1526947425960-945c6e72858f");

        mediaPayloadParam = {
          type: mediaKey,
          [mediaKey]: { link: finalUrl },
        };
      }
    }

    let sentCount = 0;
    let failedCount = 0;
    const errors: any[] = [];

    for (const formattedNumber of normalizedNumbers) {
      const templateComponents: any[] = [];

      if (hasMediaHeader && mediaPayloadParam) {
        templateComponents.push({
          type: "header",
          parameters: [mediaPayloadParam],
        });
      }

      if (cleanVariables.length > 0) {
        templateComponents.push({
          type: "body",
          parameters: cleanVariables.map((val) => ({
            type: "text",
            text: String(val).trim() || " - ",
          })),
        });
      }

      if (isMpm) {
        templateComponents.push({
          type: "button",
          sub_type: "mpm",
          index: buttonIndex,
          parameters: [
            {
              type: "action",
              action: {
                catalog_id: resolvedCatalogId,
                sections: normalizedSections,
              },
            },
          ],
        });
      } else if (isCatalog && resolvedThumbnailSku) {
        templateComponents.push({
          type: "button",
          sub_type: "catalog",
          index: buttonIndex,
          parameters: [
            {
              type: "action",
              action: {
                thumbnail_product_retailer_id: resolvedThumbnailSku,
              },
            },
          ],
        });
      } else if (isFlow && resolvedFlowId) {
        const perRecipientFlowToken =
          String(flowToken || "").trim() ||
          `flow_${formattedNumber}_${Date.now()}`;

        templateComponents.push({
          type: "button",
          sub_type: "flow",
          index: resolvedFlowButtonIndex,
          parameters: [
            {
              type: "action",
              action: {
                flow_token: perRecipientFlowToken,
                ...(resolvedFlowActionData
                  ? { flow_action_data: resolvedFlowActionData }
                  : {}),
              },
            },
          ],
        });
      }

      const payload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: formattedNumber,
        type: "template",
        template: {
          name: templateName,
          language: {
            code: language || "en_US",
          },
          ...(templateComponents.length > 0
            ? { components: templateComponents }
            : {}),
        },
      };

      let messageStatus = "SENT";
      let metaMessageId: string | null = null;
      let errorMsg = "N/A";
      const now = new Date();

      try {
        const metaRes = await fetch(
          `https://graph.facebook.com/${GRAPH_VERSION}/${cleanPhoneId}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resolvedToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(20000),
          }
        );

        const metaData = await metaRes.json();

        if (metaRes.ok && metaData.messages?.[0]?.id) {
          sentCount++;
          messageStatus = "SENT";
          metaMessageId = String(metaData.messages[0].id).trim();
        } else {
          failedCount++;
          messageStatus = "FAILED";
          const code = metaData.error?.code ? `[${metaData.error.code}] ` : "";
          const sub = metaData.error?.error_subcode
            ? ` (sub: ${metaData.error.error_subcode})`
            : "";
          errorMsg = `${code}${metaData.error?.message || "Unknown Meta API Error"}${sub}`;
          errors.push({
            number: formattedNumber,
            error: errorMsg,
          });
        }
      } catch (err: any) {
        failedCount++;
        messageStatus = "FAILED";
        errorMsg = err?.message || "Network request failed";
        errors.push({
          number: formattedNumber,
          error: errorMsg,
        });
      }

      try {
        await prisma.campaignLog.create({
          data: {
            userId: ownerUserId,
            campaignName: campaignName || `Campaign_${templateName}`,
            templateName,
            channel: channelNumber,
            recipient: formattedNumber,
            status: messageStatus,
            messageId: metaMessageId,
            cost: 0,
            errorDetails: errorMsg,
            sentAt: now,
            deliveredAt: null,
            readAt: null,
          },
        });
      } catch (logErr: any) {
        console.error(
          `DB log save failed for ${formattedNumber}:`,
          logErr?.message
        );
      }
    }

    if (sentCount === 0 && failedCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Meta Error: ${errors[0]?.error}`,
          details: errors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      sentCount,
      failedCount,
      errors,
      message: `Sent: ${sentCount} | Failed: ${failedCount} (Billed on delivery)`,
    });
  } catch (error: any) {
    console.error("Campaign Send API Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}