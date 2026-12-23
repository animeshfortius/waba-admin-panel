import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

const META_GRAPH_VERSION =
  process.env.META_GRAPH_API_VERSION?.trim() ||
  process.env.META_GRAPH_VERSION?.trim() ||
  "v21.0";
const DEFAULT_META_APP_ID = "1920311502273206";

interface NormalizedTemplateButton {
  type:
    | "URL"
    | "PHONE_NUMBER"
    | "COPY_CODE"
    | "FLOW"
    | "MPM"
    | "CATALOG"
    | "QUICK_REPLY";
  index: number;
  text?: string;
  url?: string;
  phone_number?: string;
  example?: string;
  flow_id?: string;
  flow_action?: "NAVIGATE";
  navigate_screen?: string;
  catalog_id?: string;
}

function normalizeWabaId(val?: string | null): string {
  return String(val || "")
    .replace(/^WABA_/i, "")
    .trim();
}

function safeJsonArray(raw?: string | null): any[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function safeJsonObject(raw?: string | null): Record<string, any> | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

function isAllowedGraphPagingUrl(rawUrl: string, cleanWabaId: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" || parsed.hostname !== "graph.facebook.com") {
      return false;
    }
    return parsed.pathname.includes(`/${cleanWabaId}/message_templates`);
  } catch {
    return false;
  }
}

function normalizeTemplateButtons(
  rawButtons: any[],
  options: {
    resolvedFlowId?: string;
    flowConfig?: Record<string, any> | null;
    catalogueConfig?: Record<string, any> | null;
  } = {}
): NormalizedTemplateButton[] {
  const catalogId =
    String(
      options.catalogueConfig?.catalogId ||
        options.catalogueConfig?.catalog_id ||
        ""
    ).trim() || undefined;

  return rawButtons.map((b: any, idx: number): NormalizedTemplateButton => {
    const bType = String(b?.type || b?.sub_type || "QUICK_REPLY").toUpperCase();
    const buttonIndex = typeof b?.index === "number" ? b.index : idx;

    if (bType === "URL") {
      return {
        type: "URL",
        index: buttonIndex,
        text: b.text || "View",
        url: b.value || b.url || "https://example.com",
      };
    }
    if (bType === "PHONE_NUMBER") {
      return {
        type: "PHONE_NUMBER",
        index: buttonIndex,
        text: b.text || "Call",
        phone_number: b.value || b.phone_number || "+919876543210",
      };
    }
    if (bType === "COPY_CODE") {
      return {
        type: "COPY_CODE",
        index: buttonIndex,
        example: b.value || b.example || "123456",
      };
    }
    if (bType === "FLOW" || bType === "COMPLETE FLOW") {
      const targetFlowId = String(
        b.flowId || b.flow_id || b.value || options.resolvedFlowId || ""
      ).trim();
      const targetScreenId = String(
        b.navigate_screen ||
          b.flow_action_payload?.screen ||
          options.flowConfig?.screenId ||
          ""
      ).trim();
      return {
        type: "FLOW",
        index: buttonIndex,
        text:
          b.text ||
          String(options.flowConfig?.ctaText || "Open Flow").trim() ||
          "Open Flow",
        flow_id: targetFlowId,
        flow_action: "NAVIGATE",
        ...(targetScreenId ? { navigate_screen: targetScreenId } : {}),
      };
    }
    if (bType === "MPM") {
      return {
        type: "MPM",
        index: buttonIndex,
        text: b.text || "View items",
        ...(catalogId ? { catalog_id: catalogId } : {}),
      };
    }
    if (bType === "CATALOG" || bType === "CATALOGUE") {
      return {
        type: "CATALOG",
        index: buttonIndex,
        text: b.text || "View catalog",
        ...(catalogId ? { catalog_id: catalogId } : {}),
      };
    }
    return {
      type: "QUICK_REPLY",
      index: buttonIndex,
      text: b.text || "OK",
    };
  });
}

function serializeMetaButtons(normalizedButtons: NormalizedTemplateButton[]) {
  return normalizedButtons.map((b) => {
    if (b.type === "URL") {
      return { type: "URL", text: b.text, url: b.url };
    }
    if (b.type === "PHONE_NUMBER") {
      return {
        type: "PHONE_NUMBER",
        text: b.text,
        phone_number: b.phone_number,
      };
    }
    if (b.type === "COPY_CODE") {
      return { type: "COPY_CODE", example: b.example };
    }
    if (b.type === "FLOW") {
      return {
        type: "FLOW",
        text: b.text,
        flow_id: b.flow_id,
        flow_action: "NAVIGATE",
        ...(b.navigate_screen ? { navigate_screen: b.navigate_screen } : {}),
      };
    }
    if (b.type === "CATALOG") {
      return {
        type: "CATALOG",
        text: b.text,
        ...(b.catalog_id ? { catalog_id: b.catalog_id } : {}),
      };
    }
    if (b.type === "MPM") {
      return {
        type: "MPM",
        text: b.text,
        ...(b.catalog_id ? { catalog_id: b.catalog_id } : {}),
      };
    }
    return { type: "QUICK_REPLY", text: b.text };
  });
}

function buildSyncedTemplateRecord(
  acc: any,
  tpl: any,
  fallbackUserId: string
) {
  const components = Array.isArray(tpl?.components) ? tpl.components : [];
  const headerComp = components.find((c: any) => c.type === "HEADER");
  const bodyComp = components.find((c: any) => c.type === "BODY");
  const footerComp = components.find((c: any) => c.type === "FOOTER");
  const buttonsComp = components.find((c: any) => c.type === "BUTTONS");
  const normalizedButtons = normalizeTemplateButtons(
    Array.isArray(buttonsComp?.buttons) ? buttonsComp.buttons : []
  );

  return {
    userId: acc.userId || fallbackUserId,
    wabaId: acc.wabaId,
    wabaNumber: acc.displayPhone,
    metaTemplateId: String(tpl.id),
    name: tpl.name,
    language: tpl.language,
    category: tpl.category,
    status: tpl.status,
    headerType: headerComp?.format || "NONE",
    headerText: headerComp?.text || null,
    bodyText: bodyComp?.text || "",
    footerText: footerComp?.text || null,
    buttons: normalizedButtons as unknown as Prisma.InputJsonValue,
    components,
    lastSyncedAt: new Date(),
  };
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
    const contentType = req.headers.get("content-type") || "";
    let body: any = {};
    let action: string | undefined;
    let userId: string | undefined;
    let wabaId: string | undefined;
    let name: string | undefined;
    let language: string | undefined;
    let category: string | undefined;
    let subType: string | undefined;
    let headerType: string | undefined;
    let headerText: string | undefined;
    let bodyText: string | undefined;
    let footerText: string | undefined;
    let buttons: any[] = [];
    let variableSamples: string[] = [];
    let flowId: string | undefined;
    let flowConfig: Record<string, any> | null = null;
    let catalogueConfig: Record<string, any> | null = null;
    let metaTemplateId: string | undefined;
    let templateId: string | undefined;
    let newCategory: string | undefined;
    let mediaFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      action = formData.get("action")?.toString();
      userId = formData.get("userId")?.toString();
      wabaId = formData.get("wabaId")?.toString();
      name = formData.get("name")?.toString();
      language = formData.get("language")?.toString();
      category = formData.get("category")?.toString();
      subType = formData.get("subType")?.toString();
      headerType = formData.get("headerType")?.toString();
      headerText = formData.get("headerText")?.toString();
      bodyText = formData.get("bodyText")?.toString();
      footerText = formData.get("footerText")?.toString();
      flowId = formData.get("flowId")?.toString();
      metaTemplateId = formData.get("metaTemplateId")?.toString();
      templateId = formData.get("templateId")?.toString();
      newCategory = formData.get("newCategory")?.toString();

      flowConfig = safeJsonObject(formData.get("flowConfig")?.toString());
      catalogueConfig = safeJsonObject(
        formData.get("catalogueConfig")?.toString()
      );

      const rawFile = formData.get("mediaFile");
      if (
        rawFile &&
        typeof rawFile === "object" &&
        "arrayBuffer" in rawFile &&
        (rawFile as File).size > 0
      ) {
        mediaFile = rawFile as File;
      }

      variableSamples = safeJsonArray(
        formData.get("variableSamples")?.toString()
      ).map((v) => String(v));
      buttons = safeJsonArray(formData.get("buttons")?.toString());
    } else {
      body = await req.json().catch(() => ({}));
      ({
        action,
        userId,
        wabaId,
        name,
        language,
        category,
        subType,
        headerType,
        headerText,
        bodyText,
        footerText,
        flowId,
        flowConfig = null,
        catalogueConfig = null,
        buttons = [],
        variableSamples = [],
        metaTemplateId,
        templateId,
        newCategory,
      } = body);
    }

    // =========================================================================
    // CREATE SELECTED / CUSTOMIZED LIBRARY TEMPLATE INTO PANEL + LIVE STATUS
    // =========================================================================
    if (action === "CREATE_FROM_LIBRARY") {
      const libraryTpl = body?.template;
      if (!libraryTpl || !libraryTpl.name) {
        return NextResponse.json(
          { success: false, error: "Invalid library template selected" },
          { status: 400 }
        );
      }

      const scopedAccounts = await prisma.wabaAccount.findMany({
        where: ownerWhere,
        orderBy: { createdAt: "asc" },
      });

      const targetWabaId = String(wabaId || "").trim();
      const normTargetWaba = normalizeWabaId(targetWabaId);
      const wabaAccount = targetWabaId
        ? scopedAccounts.find(
            (acc) =>
              acc.wabaId === targetWabaId ||
              acc.id === targetWabaId ||
              (normTargetWaba && normalizeWabaId(acc.wabaId) === normTargetWaba)
          )
        : scopedAccounts.find((acc) => acc.isDefault) || scopedAccounts[0];

      if (!wabaAccount) {
        return NextResponse.json(
          { success: false, error: "WABA Account not found in your scope" },
          { status: 404 }
        );
      }

      const tplCategory = String(
        body?.customCategory || libraryTpl.category || "UTILITY"
      ).toUpperCase();
      const tplLang = String(
        body?.customLanguage || libraryTpl.language || "en_US"
      ).trim();

      const rawNameSource =
        body?.customName && String(body.customName).trim()
          ? String(body.customName).trim()
          : `${String(libraryTpl.name).trim()}_${Date.now()
              .toString()
              .slice(-4)}`;

      const finalTplName = rawNameSource
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_");

      const hType = String(
        body?.customHeaderType ?? libraryTpl.headerType ?? "NONE"
      ).toUpperCase();
      const hText =
        body?.customHeaderText !== undefined
          ? String(body.customHeaderText || "").trim()
          : String(libraryTpl.headerText || "").trim();

      const libBodyText =
        body?.customBodyText !== undefined
          ? String(body.customBodyText || "")
          : libraryTpl.bodyText ||
            (tplCategory === "AUTHENTICATION"
              ? "{{1}} is your verification code."
              : "Update notification for {{1}}.");

      if (!libBodyText.trim()) {
        return NextResponse.json(
          { success: false, error: "Template body text cannot be empty" },
          { status: 400 }
        );
      }

      const libFooterText =
        body?.customFooterText !== undefined
          ? String(body.customFooterText || "").trim()
          : String(libraryTpl.footerText || "").trim();

      const samplesList: string[] = Array.isArray(body?.customVariableSamples)
        ? body.customVariableSamples
        : Array.isArray(libraryTpl.variableSamples)
          ? libraryTpl.variableSamples
          : [];

      const rawButtons: any[] = Array.isArray(body?.customButtons)
        ? body.customButtons
        : Array.isArray(libraryTpl.buttons)
          ? libraryTpl.buttons
          : [];

      const effectiveFlowConfig = body?.flowConfig || flowConfig || null;
      const effectiveCatalogueConfig =
        body?.catalogueConfig || catalogueConfig || null;
      const effectiveFlowId = String(
        body?.flowId ||
          flowId ||
          effectiveFlowConfig?.flowId ||
          effectiveFlowConfig?.flow_id ||
          ""
      ).trim();

      const normalizedButtons = normalizeTemplateButtons(rawButtons, {
        resolvedFlowId: effectiveFlowId,
        flowConfig: effectiveFlowConfig,
        catalogueConfig: effectiveCatalogueConfig,
      });

      const builtComponents: any[] = [];
      if (hType === "TEXT" && hText) {
        builtComponents.push({
          type: "HEADER",
          format: "TEXT",
          text: hText,
        });
      }

      const bodyComp: any = {
        type: "BODY",
        text: libBodyText,
      };
      if (samplesList.length > 0 && tplCategory !== "AUTHENTICATION") {
        bodyComp.example = { body_text: [samplesList] };
      }
      builtComponents.push(bodyComp);

      if (libFooterText) {
        builtComponents.push({
          type: "FOOTER",
          text: libFooterText,
        });
      }

      if (normalizedButtons.length > 0) {
        builtComponents.push({
          type: "BUTTONS",
          buttons: serializeMetaButtons(normalizedButtons),
        });
      }

      let createdMetaId: string | null = null;
      let liveStatus = "PENDING";

      const token = String(wabaAccount.accessToken || "").trim();
      const cleanWabaId = normalizeWabaId(wabaAccount.wabaId);

      if (token && !token.startsWith("mock_token") && cleanWabaId) {
        const metaPayload: Record<string, any> = {
          name: finalTplName,
          language: tplLang,
          category: tplCategory,
          components: builtComponents,
        };
        if (tplCategory === "AUTHENTICATION") {
          metaPayload.add_security_recommendation = true;
        }

        const metaCreateRes = await fetch(
          `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
            cleanWabaId
          )}/message_templates`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(metaPayload),
          }
        );
        const metaCreateData = await metaCreateRes.json().catch(() => ({}));

        if (metaCreateData?.error) {
          return NextResponse.json(
            {
              success: false,
              error:
                metaCreateData.error.error_user_msg ||
                metaCreateData.error.message ||
                "Failed to create library template on Meta",
            },
            { status: 400 }
          );
        }

        createdMetaId = metaCreateData?.id ? String(metaCreateData.id) : null;
        liveStatus = metaCreateData?.status || "PENDING";

        if (createdMetaId) {
          try {
            const statusRes = await fetch(
              `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
                createdMetaId
              )}`,
              {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
              }
            );
            const statusData = await statusRes.json().catch(() => ({}));
            if (statusRes.ok && statusData?.status) {
              liveStatus = String(statusData.status);
            }
          } catch {
            // Keep create response status
          }
        }
      }

      const savedTemplate = await prisma.whatsAppTemplate.create({
        data: {
          userId: wabaAccount.userId || tenant.userId,
          wabaId: wabaAccount.wabaId,
          wabaNumber: wabaAccount.displayPhone,
          metaTemplateId: createdMetaId,
          name: finalTplName,
          language: tplLang,
          category: tplCategory,
          status: liveStatus,
          headerType: hType === "TEXT" && hText ? "TEXT" : "NONE",
          headerText: hType === "TEXT" && hText ? hText : null,
          bodyText: libBodyText,
          footerText: libFooterText || null,
          buttons: normalizedButtons as unknown as Prisma.InputJsonValue,
          components: builtComponents,
        },
      });

      return NextResponse.json({
        success: true,
        message: `Template "${finalTplName}" created! Live Status: ${liveStatus}`,
        template: savedTemplate,
      });
    }

    // =========================================================================
    // SYNC & RETRIEVE META TEMPLATES HANDLER (Scoped to Tenant Hierarchy)
    // =========================================================================
    if (
      action === "SYNC" ||
      action === "RETRIEVE" ||
      action === "SYNC_TEMPLATES"
    ) {
      let accounts = await prisma.wabaAccount.findMany({
        where: ownerWhere,
        orderBy: { createdAt: "asc" },
      });

      if (wabaId && wabaId !== "ALL") {
        const normReq = normalizeWabaId(wabaId);
        accounts = accounts.filter(
          (acc) =>
            acc.wabaId === wabaId ||
            acc.id === wabaId ||
            (normReq && normalizeWabaId(acc.wabaId) === normReq)
        );
      } else if (
        userId &&
        (tenant.isSuperAdmin || tenant.allowedUserIds?.includes(userId))
      ) {
        accounts = accounts.filter((acc) => acc.userId === userId);
      }

      if (!accounts || accounts.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: "No onboarded WABA accounts found in your scope to sync",
          },
          { status: 404 }
        );
      }

      let syncedCount = 0;
      const errors: Array<{ wabaId: string; error: string }> = [];

      for (const acc of accounts) {
        const accToken = String(acc.accessToken || "").trim();
        if (!accToken || accToken.startsWith("mock_token")) continue;
        const cleanWabaId = normalizeWabaId(acc.wabaId);
        if (!cleanWabaId) continue;

        try {
          let nextUrl: string | null =
            `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
              cleanWabaId
            )}/message_templates?limit=250`;
          let pageCount = 0;
          const MAX_PAGES = 20;

          while (nextUrl && pageCount < MAX_PAGES) {
            pageCount++;
            const metaRes = await fetch(nextUrl, {
              headers: { Authorization: `Bearer ${accToken}` },
              cache: "no-store",
            });
            const metaData = await metaRes.json().catch(() => ({}));

            if (!metaRes.ok || !Array.isArray(metaData.data)) {
              errors.push({
                wabaId: acc.wabaId,
                error:
                  metaData?.error?.error_user_msg ||
                  metaData?.error?.message ||
                  `HTTP ${metaRes.status}`,
              });
              break;
            }

            for (const tpl of metaData.data) {
              const existing = await prisma.whatsAppTemplate.findFirst({
                where: {
                  wabaId: acc.wabaId,
                  OR: [
                    { metaTemplateId: String(tpl.id) },
                    { name: tpl.name, language: tpl.language },
                  ],
                },
              });

              const templatePayload = buildSyncedTemplateRecord(
                acc,
                tpl,
                tenant.userId
              );

              if (existing) {
                await prisma.whatsAppTemplate.update({
                  where: { id: existing.id },
                  data: templatePayload,
                });
              } else {
                await prisma.whatsAppTemplate.create({
                  data: templatePayload,
                });
              }
              syncedCount++;
            }

            const candidateNext =
              typeof metaData?.paging?.next === "string"
                ? metaData.paging.next
                : null;
            nextUrl =
              candidateNext && isAllowedGraphPagingUrl(candidateNext, cleanWabaId)
                ? candidateNext
                : null;
          }
        } catch (syncErr: any) {
          console.error(`Sync error for WABA ${acc.wabaId}:`, syncErr);
          errors.push({
            wabaId: acc.wabaId,
            error: syncErr?.message || "Sync failed",
          });
        }
      }

      return NextResponse.json({
        success: true,
        message: `Synced ${syncedCount} templates from Meta successfully!`,
        syncedCount,
        errors,
      });
    }

    // Strictly resolve WABA account within tenant scope
    const scopedAccounts = await prisma.wabaAccount.findMany({
      where: ownerWhere,
      orderBy: { createdAt: "asc" },
    });

    const normWabaId = normalizeWabaId(wabaId);
    let wabaAccount = wabaId
      ? scopedAccounts.find(
          (acc) =>
            acc.wabaId === wabaId ||
            acc.id === wabaId ||
            (normWabaId && normalizeWabaId(acc.wabaId) === normWabaId)
        )
      : scopedAccounts.find((acc) => acc.isDefault) || scopedAccounts[0];

    if (
      !wabaAccount &&
      userId &&
      (tenant.isSuperAdmin || tenant.allowedUserIds?.includes(userId))
    ) {
      wabaAccount = scopedAccounts.find((acc) => acc.userId === userId);
    }

    const token = String(wabaAccount?.accessToken || "").trim();
    if (!wabaAccount || !token) {
      return NextResponse.json(
        {
          success: false,
          error:
            "WABA Account not configured or not assigned to your account",
        },
        { status: 404 }
      );
    }

    const cleanWabaId = normalizeWabaId(wabaAccount.wabaId);

    if (action === "APPEAL_CATEGORY") {
      if (!metaTemplateId) {
        return NextResponse.json(
          { success: false, error: "Meta Template ID missing" },
          { status: 400 }
        );
      }

      const appealRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
          String(metaTemplateId).trim()
        )}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ category: newCategory || "UTILITY" }),
        }
      );

      const appealData = await appealRes.json().catch(() => ({}));
      if (appealData.error) {
        return NextResponse.json(
          { success: false, error: appealData.error.message },
          { status: 400 }
        );
      }

      try {
        if (templateId) {
          await prisma.whatsAppTemplate.updateMany({
            where: { id: templateId, ...ownerWhere },
            data: { category: newCategory || "UTILITY", status: "PENDING" },
          });
        }
      } catch (dbErr) {
        console.error("DB update warning:", dbErr);
      }

      return NextResponse.json({
        success: true,
        message: "Category change request submitted to Meta!",
      });
    }

    const resolvedFlowId = String(
      flowId || flowConfig?.flowId || flowConfig?.flow_id || ""
    ).trim();

    if (subType === "Flows" && !resolvedFlowId) {
      return NextResponse.json(
        {
          success: false,
          error: "Flow ID is required when creating a Flows template",
        },
        { status: 400 }
      );
    }

    const isCatalogSubType = subType === "Catalogue";
    const isMpmSubType = subType === "Multi-Product (MPM)";

    // Build Components for Meta with dynamic media file handle upload
    const components: any[] = [];
    const upperHeader = isCatalogSubType
      ? "NONE"
      : (headerType || "NONE").toUpperCase();
    const sanitizedHeaderText = isCatalogSubType
      ? ""
      : (headerText || "").trim();

    if (upperHeader && upperHeader !== "NONE" && upperHeader !== "") {
      if (upperHeader === "TEXT" && sanitizedHeaderText) {
        components.push({
          type: "HEADER",
          format: "TEXT",
          text: sanitizedHeaderText,
        });
      } else if (
        upperHeader === "IMAGE" ||
        upperHeader === "VIDEO" ||
        upperHeader === "DOCUMENT"
      ) {
        let sampleHandle =
          "https://images.unsplash.com/photo-1526947425960-945c6e72858f";
        if (upperHeader === "VIDEO") {
          sampleHandle =
            "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4";
        } else if (upperHeader === "DOCUMENT") {
          sampleHandle =
            "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf";
        }

        if (mediaFile) {
          try {
            const arrayBuffer = await mediaFile.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            const fileLength = buffer.length;
            const fileType = mediaFile.type || "image/png";

            const base64 = buffer.toString("base64");
            let mime = mediaFile.type;
            if (!mime || mime === "application/octet-stream") {
              if (mediaFile.name.endsWith(".pdf")) mime = "application/pdf";
              else if (mediaFile.name.match(/\.(png|jpg|jpeg)$/i))
                mime = "image/png";
              else if (mediaFile.name.match(/\.(mp4|mov)$/i))
                mime = "video/mp4";
              else mime = "application/octet-stream";
            }
            const mediaUrl = `data:${mime};base64,${base64}`;

            let libFileType = "image";
            if (mime.includes("video") || mediaFile.name.match(/\.(mp4|mov)$/i))
              libFileType = "video";
            else if (
              mime.includes("pdf") ||
              mediaFile.name.match(/\.(pdf|doc|docx)$/i)
            )
              libFileType = "document";

            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 30);

            await prisma.mediaLibrary
              .create({
                data: {
                  userId: wabaAccount.userId || tenant.userId,
                  mediaName: mediaFile.name,
                  url: mediaUrl,
                  wabaNumber: wabaAccount.displayPhone || wabaAccount.wabaId,
                  fileType: libFileType,
                  expiresAt,
                },
              })
              .catch((err) =>
                console.error("Media Library template mirror warning:", err)
              );

            const appId = String(
              process.env.NEXT_PUBLIC_META_APP_ID || DEFAULT_META_APP_ID
            ).trim();
            const initRes = await fetch(
              `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
                appId
              )}/uploads?file_length=${fileLength}&file_type=${encodeURIComponent(
                fileType
              )}`,
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            );
            const initData = await initRes.json().catch(() => ({}));

            if (initData && initData.id) {
              const uploadSessionId = initData.id;

              const uploadRes = await fetch(
                `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
                  uploadSessionId
                )}`,
                {
                  method: "POST",
                  headers: {
                    Authorization: `Bearer ${token}`,
                    file_offset: "0",
                    "Content-Type": fileType,
                  },
                  body: buffer,
                }
              );
              const uploadData = await uploadRes.json().catch(() => ({}));

              if (uploadData && uploadData.h) {
                sampleHandle = uploadData.h;
              }
            }
          } catch (uploadErr) {
            console.error(
              "Meta media upload warning, using fallback sample handle:",
              uploadErr
            );
          }
        }

        components.push({
          type: "HEADER",
          format: upperHeader,
          example: { header_handle: [sampleHandle] },
        });
      }
    }

    if (!bodyText) {
      return NextResponse.json(
        { success: false, error: "Message body text cannot be empty" },
        { status: 400 }
      );
    }

    const bodyComponent: any = {
      type: "BODY",
      text: bodyText,
    };

    if (
      variableSamples &&
      Array.isArray(variableSamples) &&
      variableSamples.length > 0
    ) {
      bodyComponent.example = {
        body_text: [variableSamples],
      };
    }

    components.push(bodyComponent);

    if (footerText && footerText.trim() !== "") {
      components.push({ type: "FOOTER", text: footerText });
    }

    const rawEffectiveButtons =
      Array.isArray(buttons) && buttons.length > 0
        ? buttons
        : subType === "Flows" && resolvedFlowId
          ? [
              {
                type: "FLOW",
                text:
                  String(flowConfig?.ctaText || "Open Flow").trim() ||
                  "Open Flow",
                flowId: resolvedFlowId,
                value: resolvedFlowId,
              },
            ]
          : isMpmSubType
            ? [{ type: "MPM", text: "View items" }]
            : isCatalogSubType
              ? [{ type: "CATALOG", text: "View catalog" }]
              : [];

    const effectiveButtons = normalizeTemplateButtons(rawEffectiveButtons, {
      resolvedFlowId,
      flowConfig,
      catalogueConfig,
    });

    if (effectiveButtons.length > 0) {
      components.push({
        type: "BUTTONS",
        buttons: serializeMetaButtons(effectiveButtons),
      });
    }

    const formattedName = (name || "template")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_]/g, "_");

    const createRes = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
        cleanWabaId
      )}/message_templates`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formattedName,
          language: language || "en_US",
          category: category || "MARKETING",
          components,
        }),
      }
    );

    const createData = await createRes.json().catch(() => ({}));

    if (createData.error) {
      return NextResponse.json(
        {
          success: false,
          error: createData.error.error_user_msg || createData.error.message,
        },
        { status: 400 }
      );
    }

    let savedTemplate = null;
    try {
      savedTemplate = await prisma.whatsAppTemplate.create({
        data: {
          userId: wabaAccount.userId || tenant.userId,
          wabaId: wabaAccount.wabaId,
          wabaNumber: wabaAccount.displayPhone,
          metaTemplateId: String(createData.id),
          name: formattedName,
          language: language || "en_US",
          category: createData.category || category,
          status: createData.status || "PENDING",
          headerType: upperHeader,
          headerText: sanitizedHeaderText || null,
          bodyText,
          footerText: footerText || null,
          buttons: effectiveButtons as unknown as Prisma.InputJsonValue,
          components,
        },
      });
    } catch (dbError) {
      console.error("Database save warning:", dbError);
    }

    return NextResponse.json({
      success: true,
      message:
        "Template submitted and media mirrored to Media Library successfully!",
      template: savedTemplate || {
        id: createData.id,
        name: formattedName,
        status: "PENDING",
      },
      metaMeta: {
        flowId: resolvedFlowId || null,
        catalogueId: catalogueConfig?.catalogId || null,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function PUT() {
  return NextResponse.json(
    { success: false, error: "PUT operation is not supported" },
    { status: 405 }
  );
}

export async function DELETE(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const { searchParams } = new URL(req.url);
    let body: any = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const templateId = String(
      searchParams.get("templateId") || body?.templateId || ""
    ).trim();
    const rawWabaId = String(
      searchParams.get("wabaId") || body?.wabaId || ""
    ).trim();
    let templateName = String(
      searchParams.get("name") || body?.name || ""
    ).trim();
    let metaTemplateId = String(
      searchParams.get("metaTemplateId") || body?.metaTemplateId || ""
    ).trim();
    const deleteFromMeta =
      (searchParams.get("deleteFromMeta") ??
        String(body?.deleteFromMeta ?? "true")) !== "false";

    if (!templateId && !templateName && !metaTemplateId) {
      return NextResponse.json(
        { success: false, error: "Template identifier is required" },
        { status: 400 }
      );
    }

    const existingTpl = await prisma.whatsAppTemplate.findFirst({
      where: {
        ...ownerWhere,
        ...(templateId
          ? { id: templateId }
          : metaTemplateId
            ? { metaTemplateId }
            : { name: templateName }),
      },
    });

    if (!templateName && existingTpl?.name) {
      templateName = existingTpl.name;
    }
    if (!metaTemplateId && existingTpl?.metaTemplateId) {
      metaTemplateId = existingTpl.metaTemplateId;
    }

    const effectiveWabaId = rawWabaId || existingTpl?.wabaId || "";
    const normEffectiveWaba = normalizeWabaId(effectiveWabaId);
    const scopedAccounts = await prisma.wabaAccount.findMany({
      where: ownerWhere,
      orderBy: { createdAt: "asc" },
    });

    const wabaAccount = effectiveWabaId
      ? scopedAccounts.find(
          (acc) =>
            acc.wabaId === effectiveWabaId ||
            acc.id === effectiveWabaId ||
            (normEffectiveWaba &&
              normalizeWabaId(acc.wabaId) === normEffectiveWaba)
        )
      : scopedAccounts.find((acc) => acc.isDefault) || scopedAccounts[0];

    let deletedFromMeta = false;
    let metaWarning = "";

    if (deleteFromMeta && wabaAccount) {
      const token = String(wabaAccount.accessToken || "").trim();
      const cleanWabaId = normalizeWabaId(wabaAccount.wabaId);

      if (token && !token.startsWith("mock_token") && cleanWabaId) {
        if (templateName) {
          const metaByNameRes = await fetch(
            `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
              cleanWabaId
            )}/message_templates?name=${encodeURIComponent(templateName)}`,
            {
              method: "DELETE",
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );
          const metaByNameData = await metaByNameRes.json().catch(() => ({}));
          if (metaByNameRes.ok && metaByNameData?.success) {
            deletedFromMeta = true;
          } else if (metaByNameData?.error) {
            metaWarning =
              metaByNameData.error.error_user_msg ||
              metaByNameData.error.message ||
              "";
          }
        }

        if (!deletedFromMeta && metaTemplateId && templateName) {
          const metaByIdNameRes = await fetch(
            `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
              cleanWabaId
            )}/message_templates?hsm_id=${encodeURIComponent(
              metaTemplateId
            )}&name=${encodeURIComponent(templateName)}`,
            {
              method: "DELETE",
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );
          const metaByIdNameData = await metaByIdNameRes.json().catch(() => ({}));
          if (metaByIdNameRes.ok && metaByIdNameData?.success) {
            deletedFromMeta = true;
            metaWarning = "";
          }
        }
      }
    }

    if (existingTpl) {
      await prisma.whatsAppTemplate.delete({
        where: { id: existingTpl.id },
      });
    } else if (templateId) {
      await prisma.whatsAppTemplate.deleteMany({
        where: { id: templateId, ...ownerWhere },
      });
    }

    const displayName = templateName || templateId;
    const message = deletedFromMeta
      ? `Template "${displayName}" deleted permanently from panel and Meta.`
      : metaWarning
        ? `Template "${displayName}" removed from panel (Meta note: ${metaWarning}).`
        : `Template "${displayName}" deleted from panel.`;

    return NextResponse.json({
      success: true,
      deletedFromMeta,
      message,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to delete template" },
      { status: 500 }
    );
  }
}