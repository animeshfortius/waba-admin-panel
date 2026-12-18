import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

const META_GRAPH_VERSION = "v21.0";

interface NormalizedTemplateButton {
  type: string;
  text: string;
  index: number;
  url?: string;
  phoneNumber?: string;
  catalogId?: string;
  productRetailerIds?: string[];
}

interface CatalogTemplateMetadata {
  hasCatalogButton: boolean;
  hasMpmButton: boolean;
  templateSubType: "MPM" | "CATALOG" | "STANDARD";
  catalogButtonIndex: number | null;
  catalogId: string | null;
  productRetailerIds: string[];
  buttons: NormalizedTemplateButton[];
}

function isValidFilterParam(val?: string | null): boolean {
  const clean = String(val || "").trim();
  return (
    Boolean(clean) &&
    clean !== "undefined" &&
    clean !== "null" &&
    clean !== "ALL"
  );
}

function normalizeId(val?: string | null): string {
  return String(val || "")
    .replace(/^WABA_/i, "")
    .replace(/^PHONE_/i, "")
    .trim();
}

function extractCommerceMetadata(
  rawButtons: any[],
  components: any[]
): CatalogTemplateMetadata {
  const buttonsList = Array.isArray(rawButtons) ? rawButtons : [];
  const compList = Array.isArray(components) ? components : [];

  const normalizedButtons: NormalizedTemplateButton[] = buttonsList.map(
    (btn: any, idx: number) => {
      const rawType = String(btn?.type || btn?.sub_type || "").toUpperCase();
      const retailerIds: string[] = Array.isArray(btn?.product_retailer_ids)
        ? btn.product_retailer_ids.map((id: any) => String(id).trim()).filter(Boolean)
        : Array.isArray(btn?.sections)
          ? btn.sections.flatMap((s: any) =>
              Array.isArray(s?.product_retailer_ids)
                ? s.product_retailer_ids.map((id: any) => String(id).trim()).filter(Boolean)
                : []
            )
          : [];

      const catalogId =
        String(
          btn?.catalog_id ||
            btn?.catalogId ||
            btn?.example?.catalog_id ||
            ""
        ).trim() || undefined;

      return {
        type: rawType || "UNKNOWN",
        text: String(btn?.text || btn?.title || "").trim(),
        index: typeof btn?.index === "number" ? btn.index : idx,
        ...(btn?.url ? { url: String(btn.url) } : {}),
        ...(btn?.phone_number ? { phoneNumber: String(btn.phone_number) } : {}),
        ...(catalogId ? { catalogId } : {}),
        ...(retailerIds.length > 0 ? { productRetailerIds: retailerIds } : {}),
      };
    }
  );

  const mpmIdx = normalizedButtons.findIndex((b) =>
    ["MPM", "MULTI_PRODUCT", "PRODUCT_LIST"].includes(b.type)
  );
  const catalogIdx = normalizedButtons.findIndex((b) =>
    ["CATALOG", "CATALOGUE", "SPM", "SINGLE_PRODUCT"].includes(b.type)
  );

  const compBlob = JSON.stringify(compList).toUpperCase();
  const hasMpmButton =
    mpmIdx >= 0 ||
    compBlob.includes('"SUB_TYPE":"MPM"') ||
    compBlob.includes("MULTI_PRODUCT");

  const hasCatalogButton =
    catalogIdx >= 0 ||
    hasMpmButton ||
    compBlob.includes('"SUB_TYPE":"CATALOG"') ||
    compBlob.includes('"TYPE":"CATALOG"');

  const buttonIndex =
    mpmIdx >= 0
      ? normalizedButtons[mpmIdx].index
      : catalogIdx >= 0
        ? normalizedButtons[catalogIdx].index
        : null;

  const catalogId =
    (mpmIdx >= 0 ? normalizedButtons[mpmIdx].catalogId : null) ||
    (catalogIdx >= 0 ? normalizedButtons[catalogIdx].catalogId : null) ||
    null;

  const productRetailerIds = Array.from(
    new Set(
      normalizedButtons.flatMap((b) => b.productRetailerIds || []).filter(Boolean)
    )
  );

  const templateSubType: "MPM" | "CATALOG" | "STANDARD" = hasMpmButton
    ? "MPM"
    : hasCatalogButton
      ? "CATALOG"
      : "STANDARD";

  return {
    hasCatalogButton,
    hasMpmButton,
    templateSubType,
    catalogButtonIndex: buttonIndex,
    catalogId,
    productRetailerIds,
    buttons: normalizedButtons,
  };
}

function buildTemplateComponentsPayload(metaData: any) {
  const components = Array.isArray(metaData?.components)
    ? metaData.components
    : [];
  const headerComp = components.find((c: any) => c.type === "HEADER");
  const bodyComp = components.find((c: any) => c.type === "BODY");
  const footerComp = components.find((c: any) => c.type === "FOOTER");
  const buttonsComp = components.find((c: any) => c.type === "BUTTONS");

  const commerceMeta = extractCommerceMetadata(
    buttonsComp?.buttons || [],
    components
  );

  return {
    headerType: headerComp?.format || "NONE",
    headerText: headerComp?.text || null,
    bodyText: bodyComp?.text || "",
    footerText: footerComp?.text || null,
    buttons: commerceMeta.buttons,
    components,
    commerceMeta,
  };
}

export async function GET(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const requestedUserId = searchParams.get("userId")?.trim() || "";
    const requestedWabaId = searchParams.get("wabaId")?.trim() || "";
    const requestedPhoneNumberId =
      searchParams.get("phoneNumberId")?.trim() ||
      searchParams.get("channelId")?.trim() ||
      "";
    const statusFilter = String(searchParams.get("status") || "")
      .trim()
      .toUpperCase();
    const action = searchParams.get("action")?.trim() || "";

    const ownerWhere = getOwnerWhere(tenant);

    // Fetch WABA accounts within tenant scope
    let accounts = await prisma.wabaAccount.findMany({
      where: ownerWhere,
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        userId: true,
        wabaId: true,
        phoneNumberId: true,
        displayPhone: true,
        displayName: true,
        accessToken: true,
      },
    });

    if (
      isValidFilterParam(requestedUserId) &&
      requestedUserId !== "emergency_admin_id"
    ) {
      if (tenant.isSuperAdmin) {
        accounts = accounts.filter((acc) => acc.userId === requestedUserId);
      } else if (tenant.allowedUserIds?.includes(requestedUserId)) {
        accounts = accounts.filter((acc) => acc.userId === requestedUserId);
      } else {
        accounts = [];
      }
    }

    if (isValidFilterParam(requestedWabaId)) {
      const cleanReqWaba = normalizeId(requestedWabaId);
      accounts = accounts.filter(
        (acc) =>
          String(acc.wabaId || "").trim() === requestedWabaId ||
          normalizeId(acc.wabaId) === cleanReqWaba
      );
    }

    if (isValidFilterParam(requestedPhoneNumberId)) {
      const cleanReqPhone = normalizeId(requestedPhoneNumberId);
      accounts = accounts.filter(
        (acc) =>
          String(acc.phoneNumberId || "").trim() === requestedPhoneNumberId ||
          normalizeId(acc.phoneNumberId) === cleanReqPhone
      );
    }

    const accountByNormWaba = new Map<
      string,
      {
        phoneNumberId: string | null;
        displayPhone: string | null;
        displayName: string | null;
      }
    >();
    for (const acc of accounts) {
      const norm = normalizeId(acc.wabaId);
      if (norm && !accountByNormWaba.has(norm)) {
        accountByNormWaba.set(norm, {
          phoneNumberId: acc.phoneNumberId || null,
          displayPhone: acc.displayPhone || null,
          displayName: acc.displayName || null,
        });
      }
    }

    if (action === "GET_RECLASSIFIED") {
      const reviewableTemplates: any[] = [];

      for (const acc of accounts) {
        const token = String(acc.accessToken || "").trim();
        if (!token || token.startsWith("mock_token")) continue;
        const cleanWabaId = normalizeId(acc.wabaId);
        if (!cleanWabaId) continue;

        try {
          const metaRes = await fetch(
            `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
              cleanWabaId
            )}/message_templates?limit=250`,
            {
              headers: { Authorization: `Bearer ${token}` },
              cache: "no-store",
            }
          );
          const metaData = await metaRes.json().catch(() => ({}));

          if (metaRes.ok && Array.isArray(metaData.data)) {
            for (const tpl of metaData.data) {
              if (
                tpl.status === "REJECTED" ||
                tpl.category_update ||
                tpl.previous_category ||
                tpl.status === "FLAGGED"
              ) {
                reviewableTemplates.push({
                  wabaId: acc.wabaId,
                  phoneNumberId: acc.phoneNumberId || null,
                  wabaNumber: acc.displayPhone || "N/A",
                  metaTemplateId: tpl.id,
                  name: tpl.name,
                  language: tpl.language || "en_US",
                  category: tpl.category,
                  previousCategory: tpl.previous_category || "UTILITY",
                  status: tpl.status,
                });
              }
            }
          }
        } catch (metaErr) {
          console.error(`Meta fetch error for WABA ${acc.wabaId}:`, metaErr);
        }
      }

      return NextResponse.json({
        success: true,
        reviewableTemplates,
      });
    }

    const hasSpecificAccountOrWabaFilter =
      isValidFilterParam(requestedUserId) ||
      isValidFilterParam(requestedWabaId) ||
      isValidFilterParam(requestedPhoneNumberId);

    const scopedWabaIds = Array.from(
      new Set(
        accounts
          .flatMap((acc) => {
            const raw = String(acc.wabaId || "").trim();
            const stripped = normalizeId(raw);
            return [raw, stripped, stripped ? `WABA_${stripped}` : ""].filter(
              Boolean
            );
          })
          .filter(Boolean)
      )
    );

    const scopedUserIds = Array.from(
      new Set(
        [
          ...accounts.map((acc) => acc.userId).filter(Boolean),
          ...(isValidFilterParam(requestedUserId) ? [requestedUserId] : []),
        ].filter(Boolean)
      )
    );

    const templateWhere: any = {
      ...(statusFilter && statusFilter !== "ALL"
        ? { status: statusFilter }
        : {}),
    };

    if (hasSpecificAccountOrWabaFilter) {
      if (accounts.length === 0 && !isValidFilterParam(requestedUserId)) {
        templateWhere.wabaId = "__NONE__";
      } else {
        const conditions: any[] = [];
        if (scopedWabaIds.length > 0) {
          conditions.push({ wabaId: { in: scopedWabaIds } });
        }
        if (scopedUserIds.length > 0) {
          conditions.push({ userId: { in: scopedUserIds } });
        }
        if (conditions.length > 0) {
          templateWhere.OR = conditions;
        } else {
          templateWhere.wabaId = "__NONE__";
        }
      }
    } else if (!tenant.isSuperAdmin) {
      const nonAdminConditions: any[] = [];
      if (scopedWabaIds.length > 0) {
        nonAdminConditions.push({ wabaId: { in: scopedWabaIds } });
      }
      if (tenant.userId) {
        nonAdminConditions.push({ userId: tenant.userId });
      }
      if (tenant.allowedUserIds && tenant.allowedUserIds.length > 0) {
        nonAdminConditions.push({ userId: { in: tenant.allowedUserIds } });
      }
      if (nonAdminConditions.length > 0) {
        templateWhere.OR = nonAdminConditions;
      } else {
        templateWhere.wabaId = "__NONE__";
      }
    }

    let rawTemplates: any[] = [];
    try {
      rawTemplates = await prisma.whatsAppTemplate.findMany({
        where: templateWhere,
        orderBy: { createdAt: "desc" },
      });
    } catch (e) {
      console.error("Template fetch error:", e);
    }

    const templates = rawTemplates.map((tpl) => {
      const accInfo = accountByNormWaba.get(normalizeId(tpl.wabaId));
      const parsedButtons = Array.isArray(tpl.buttons) ? tpl.buttons : [];
      const parsedComponents = Array.isArray(tpl.components)
        ? tpl.components
        : [];
      const commerceMeta = extractCommerceMetadata(
        parsedButtons,
        parsedComponents
      );

      return {
        ...tpl,
        phoneNumberId: accInfo?.phoneNumberId ?? tpl.phoneNumberId ?? null,
        wabaNumber: tpl.wabaNumber ?? accInfo?.displayPhone ?? null,
        templateSubType: commerceMeta.templateSubType,
        catalogueConfig: {
          hasCatalogButton: commerceMeta.hasCatalogButton,
          hasMpmButton: commerceMeta.hasMpmButton,
          catalogButtonIndex: commerceMeta.catalogButtonIndex,
          catalogId: commerceMeta.catalogId,
          productRetailerIds: commerceMeta.productRetailerIds,
        },
      };
    });

    let userRates = {
      marketing: 0.8046,
      utility: 0.155,
      authentication: 0.155,
      service: 0.155,
    };

    try {
      const rateTargetUserId =
        isValidFilterParam(requestedUserId) &&
        requestedUserId !== "emergency_admin_id" &&
        (tenant.isSuperAdmin || tenant.allowedUserIds?.includes(requestedUserId))
          ? requestedUserId
          : accounts[0]?.userId || tenant.userId;

      if (rateTargetUserId && rateTargetUserId !== "emergency_admin_id") {
        const dbUser = await prisma.user.findUnique({
          where: { id: rateTargetUserId },
        });

        if (dbUser) {
          userRates = {
            marketing: Number(dbUser.perMsgRate ?? 0.8046),
            utility: Number(dbUser.utilityRate ?? 0.155),
            authentication: Number(dbUser.authRate ?? 0.155),
            service: Number(dbUser.serviceRate ?? 0.155),
          };
        }
      }
    } catch (rateErr) {
      console.error("Error fetching user pricing rates:", rateErr);
    }

    const safeAccounts = accounts.map(({ accessToken: _t, ...rest }) => rest);

    return NextResponse.json({
      success: true,
      templates,
      wabaAccounts: safeAccounts,
      userRates,
    });
  } catch (error: any) {
    console.error("GET Templates Route Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to fetch templates",
        wabaAccounts: [],
        templates: [],
        reviewableTemplates: [],
        userRates: {
          marketing: 0.8046,
          utility: 0.155,
          authentication: 0.155,
          service: 0.155,
        },
      },
      { status: 500 }
    );
  }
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

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const { action, templateId, userId, wabaId, phoneNumberId } = body;
    const ownerWhere = getOwnerWhere(tenant);

    if (action === "SYNC_SINGLE") {
      if (!templateId) {
        return NextResponse.json(
          { success: false, error: "Template ID missing" },
          { status: 400 }
        );
      }

      const targetTemplate = await prisma.whatsAppTemplate.findFirst({
        where: { id: String(templateId).trim(), ...ownerWhere },
      });
      if (!targetTemplate) {
        return NextResponse.json(
          { success: false, error: "Template not found or access denied" },
          { status: 404 }
        );
      }

      const cleanTplWaba = normalizeId(targetTemplate.wabaId);
      const wabaAccount = await prisma.wabaAccount.findFirst({
        where: {
          ...ownerWhere,
          OR: [
            { wabaId: targetTemplate.wabaId },
            ...(cleanTplWaba
              ? [{ wabaId: cleanTplWaba }, { wabaId: `WABA_${cleanTplWaba}` }]
              : []),
          ],
        },
      });
      const token = String(wabaAccount?.accessToken || "").trim();
      if (!wabaAccount || !token) {
        return NextResponse.json(
          { success: false, error: "Access token not found" },
          { status: 404 }
        );
      }

      const metaTemplateId = String(targetTemplate.metaTemplateId || "").trim();
      if (!metaTemplateId) {
        return NextResponse.json(
          {
            success: false,
            error: "Meta Template ID not found; run full template sync instead",
          },
          { status: 400 }
        );
      }

      const metaRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
          metaTemplateId
        )}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }
      );
      const metaData = await metaRes.json().catch(() => ({}));

      if (!metaRes.ok || metaData.error) {
        return NextResponse.json(
          {
            success: false,
            error:
              metaData?.error?.message || "Failed to sync template from Meta",
          },
          { status: 400 }
        );
      }

      const compPayload = buildTemplateComponentsPayload(metaData);

      const updatedTemplate = await prisma.whatsAppTemplate.update({
        where: { id: targetTemplate.id },
        data: {
          status: metaData.status || targetTemplate.status,
          category: metaData.category || targetTemplate.category,
          headerType: compPayload.headerType,
          headerText: compPayload.headerText,
          bodyText: compPayload.bodyText || targetTemplate.bodyText,
          footerText: compPayload.footerText,
          buttons: compPayload.buttons as any,
          components: compPayload.components as any,
        },
      });

      return NextResponse.json({
        success: true,
        message: "Template synced successfully!",
        template: {
          ...updatedTemplate,
          phoneNumberId: wabaAccount.phoneNumberId || null,
          templateSubType: compPayload.commerceMeta.templateSubType,
          catalogueConfig: {
            hasCatalogButton: compPayload.commerceMeta.hasCatalogButton,
            hasMpmButton: compPayload.commerceMeta.hasMpmButton,
            catalogButtonIndex: compPayload.commerceMeta.catalogButtonIndex,
            catalogId: compPayload.commerceMeta.catalogId,
            productRetailerIds: compPayload.commerceMeta.productRetailerIds,
          },
        },
      });
    }

    let accountsToSync = await prisma.wabaAccount.findMany({
      where: ownerWhere,
      orderBy: { createdAt: "asc" },
    });

    if (isValidFilterParam(userId) && userId !== "emergency_admin_id") {
      if (tenant.isSuperAdmin || tenant.allowedUserIds?.includes(userId)) {
        accountsToSync = accountsToSync.filter((acc) => acc.userId === userId);
      } else {
        accountsToSync = [];
      }
    }

    if (isValidFilterParam(wabaId)) {
      const cleanReqWaba = normalizeId(wabaId);
      accountsToSync = accountsToSync.filter(
        (acc) =>
          String(acc.wabaId || "").trim() === String(wabaId).trim() ||
          normalizeId(acc.wabaId) === cleanReqWaba
      );
    }

    if (isValidFilterParam(phoneNumberId)) {
      const cleanReqPhone = normalizeId(phoneNumberId);
      accountsToSync = accountsToSync.filter(
        (acc) =>
          String(acc.phoneNumberId || "").trim() ===
            String(phoneNumberId).trim() ||
          normalizeId(acc.phoneNumberId) === cleanReqPhone
      );
    }

    let syncedCount = 0;

    for (const acc of accountsToSync) {
      const token = String(acc.accessToken || "").trim();
      if (!token || token.startsWith("mock_token")) continue;
      const cleanWabaId = normalizeId(acc.wabaId);
      if (!cleanWabaId) continue;

      try {
        const metaRes = await fetch(
          `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
            cleanWabaId
          )}/message_templates?limit=250`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }
        );
        const metaData = await metaRes.json().catch(() => ({}));

        if (metaRes.ok && Array.isArray(metaData.data)) {
          for (const tpl of metaData.data) {
            const compPayload = buildTemplateComponentsPayload(tpl);

            const existing = await prisma.whatsAppTemplate.findFirst({
              where: {
                wabaId: { in: [acc.wabaId, cleanWabaId, `WABA_${cleanWabaId}`] },
                OR: [
                  { metaTemplateId: String(tpl.id) },
                  { name: tpl.name, language: tpl.language },
                ],
              },
            });

            const payload = {
              userId: acc.userId || tenant.userId,
              wabaId: acc.wabaId,
              wabaNumber: acc.displayPhone,
              metaTemplateId: String(tpl.id),
              name: tpl.name,
              language: tpl.language,
              category: tpl.category,
              status: tpl.status,
              headerType: compPayload.headerType,
              headerText: compPayload.headerText,
              bodyText: compPayload.bodyText,
              footerText: compPayload.footerText,
              buttons: compPayload.buttons as any,
              components: compPayload.components as any,
            };

            if (existing) {
              await prisma.whatsAppTemplate.update({
                where: { id: existing.id },
                data: payload,
              });
            } else {
              await prisma.whatsAppTemplate.create({ data: payload });
            }
            syncedCount++;
          }
        }
      } catch (syncErr) {
        console.error(`Sync error for WABA ${acc.wabaId}:`, syncErr);
      }
    }

    const scopedWabaIds = Array.from(
      new Set(
        accountsToSync
          .flatMap((a) => {
            const raw = String(a.wabaId || "").trim();
            const stripped = normalizeId(raw);
            return [raw, stripped, stripped ? `WABA_${stripped}` : ""].filter(
              Boolean
            );
          })
          .filter(Boolean)
      )
    );

    const postWhere: any = {};
    if (scopedWabaIds.length > 0) {
      postWhere.wabaId = { in: scopedWabaIds };
    } else if (isValidFilterParam(userId) && userId !== "emergency_admin_id") {
      postWhere.userId = userId;
    } else if (!tenant.isSuperAdmin) {
      postWhere.wabaId = "__NONE__";
    }

    const rawUpdated = await prisma.whatsAppTemplate.findMany({
      where: postWhere,
      orderBy: { createdAt: "desc" },
    });

    const syncPhoneByWaba = new Map<string, string | null>();
    for (const acc of accountsToSync) {
      const norm = normalizeId(acc.wabaId);
      if (norm && !syncPhoneByWaba.has(norm)) {
        syncPhoneByWaba.set(norm, acc.phoneNumberId || null);
      }
    }

    const updatedTemplates = rawUpdated.map((tpl) => {
      const parsedButtons = Array.isArray(tpl.buttons) ? tpl.buttons : [];
      const parsedComponents = Array.isArray(tpl.components)
        ? tpl.components
        : [];
      const commerceMeta = extractCommerceMetadata(
        parsedButtons,
        parsedComponents
      );

      return {
        ...tpl,
        phoneNumberId: syncPhoneByWaba.get(normalizeId(tpl.wabaId)) ?? null,
        templateSubType: commerceMeta.templateSubType,
        catalogueConfig: {
          hasCatalogButton: commerceMeta.hasCatalogButton,
          hasMpmButton: commerceMeta.hasMpmButton,
          catalogButtonIndex: commerceMeta.catalogButtonIndex,
          catalogId: commerceMeta.catalogId,
          productRetailerIds: commerceMeta.productRetailerIds,
        },
      };
    });

    return NextResponse.json({
      success: true,
      message: `Synced ${syncedCount} templates from Meta successfully!`,
      syncedCount,
      templates: updatedTemplates,
      data: updatedTemplates,
    });
  } catch (error: any) {
    console.error("POST Templates Route Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to sync templates" },
      { status: 500 }
    );
  }
}