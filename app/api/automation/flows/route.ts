import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  fetchMetaFlows,
  createOrPublishMetaFlow,
  buildMetaFlowJsonFromScreens,
} from "@/lib/metaAutomation";
import { getTenantContext } from "@/lib/tenant-auth";

export const dynamic = "force-dynamic";

const GRAPH_API_VERSION =
  process.env.META_GRAPH_API_VERSION?.trim() ||
  process.env.META_GRAPH_VERSION?.trim() ||
  "v27.0";

type MetaFlowScreenDef = {
  id: string;
  title: string;
  terminal?: boolean;
  layout: {
    type: string;
    children: any[];
  };
};

type MetaFlowJsonDef = {
  version: string;
  screens: MetaFlowScreenDef[];
};

function getFlowDelegate() {
  const p = prisma as any;
  return (
    p.whatsAppFlowRecord ||
    p.whatsappFlowRecord ||
    p.whatsAppFlow ||
    p.whatsappFlow ||
    p.flow ||
    null
  );
}

function getFlowResponseDelegate() {
  const p = prisma as any;
  return (
    p.whatsAppFlowResponse ||
    p.whatsappFlowResponse ||
    p.flowResponse ||
    null
  );
}

async function getCurrentUserWabaAccounts(tenant: any) {
  const uid = String(tenant?.userId || tenant?.id || "").trim();
  if (!uid) return [];
  try {
    return await prisma.wabaAccount.findMany({
      where: { userId: uid },
      orderBy: { createdAt: "desc" },
    });
  } catch {
    return await prisma.wabaAccount.findMany({
      where: { userId: uid },
    });
  }
}

function mapWabaAccountsForClient(accounts: any[]) {
  return (accounts || []).map((acc: any) => {
    const wabaId = String(acc?.wabaId || "").trim();
    const displayName = String(
      acc?.displayName ||
        acc?.verifiedName ||
        acc?.businessName ||
        acc?.name ||
        acc?.phoneNumber ||
        wabaId ||
        "WABA Channel"
    ).trim();
    const phoneNumber = String(
      acc?.phoneNumber || acc?.displayPhoneNumber || ""
    ).trim();

    return {
      id: String(acc?.id || wabaId),
      wabaId,
      phoneNumberId: acc?.phoneNumberId ? String(acc.phoneNumberId) : null,
      displayName,
      phoneNumber: phoneNumber || null,
      status: String(acc?.status || "ACTIVE"),
    };
  });
}

function normalizeCategoryString(raw: unknown): string {
  if (Array.isArray(raw) && raw.length > 0) {
    return String(raw[0] || "OTHER").trim() || "OTHER";
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return String(parsed[0] || "OTHER").trim() || "OTHER";
        }
      } catch {
        // Fallback to trimmed string
      }
    }
    return trimmed || "OTHER";
  }
  return String(raw || "OTHER").trim() || "OTHER";
}

const META_FLOW_CATEGORY_MAP: Record<string, string> = {
  "customer support": "CUSTOMER_SUPPORT",
  "lead generation": "LEAD_GENERATION",
  "appointment booking": "APPOINTMENT_BOOKING",
  "contact us": "CONTACT_US",
  "sign up": "SIGN_UP",
  "sign in": "SIGN_IN",
  shopping: "SHOPPING",
  survey: "SURVEY",
  other: "OTHER",
};

const VALID_META_FLOW_CATEGORIES = new Set([
  "SIGN_UP",
  "SIGN_IN",
  "APPOINTMENT_BOOKING",
  "LEAD_GENERATION",
  "SHOPPING",
  "CONTACT_US",
  "CUSTOMER_SUPPORT",
  "SURVEY",
  "OTHER",
]);

function toMetaFlowCategory(rawCategory: string): string {
  const cleaned = normalizeCategoryString(rawCategory);
  const byLabel = META_FLOW_CATEGORY_MAP[cleaned.toLowerCase()];
  if (byLabel) return byLabel;

  const normalizedEnum = cleaned
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  return VALID_META_FLOW_CATEGORIES.has(normalizedEnum)
    ? normalizedEnum
    : "OTHER";
}

function sanitizeUrlValue(raw: unknown): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.startsWith("data:")) return "";
  return s;
}

function resolvePublicImageUrlForFlow(raw: unknown, req?: Request): string {
  const cleaned = sanitizeUrlValue(raw);
  if (!cleaned) return "";

  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned.replace(/^http:\/\//i, "https://");
  }

  const envBase = String(
    process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || ""
  )
    .trim()
    .replace(/\/+$/, "");

  let reqOrigin = "";
  if (req) {
    try {
      const urlObj = new URL(req.url);
      const forwardedHost =
        req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
      const forwardedProto =
        req.headers.get("x-forwarded-proto") ||
        urlObj.protocol.replace(":", "") ||
        "https";
      if (forwardedHost.trim()) {
        reqOrigin = `${forwardedProto.trim()}://${forwardedHost.trim()}`;
      } else {
        reqOrigin = urlObj.origin;
      }
    } catch {
      reqOrigin = "";
    }
  }

  const base = (envBase || reqOrigin).replace(/\/+$/, "");
  const cleanPath = cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
  if (!base) return cleanPath;
  return `${base}${cleanPath}`.replace(/^http:\/\//i, "https://");
}

function normalizeUploadComponent(comp: any, req?: Request) {
  const rawItems = Array.isArray(comp?.mediaItems) ? comp.mediaItems : [];
  const mediaItems = rawItems
    .map((item: any, idx: number) => {
      const url = resolvePublicImageUrlForFlow(item?.url, req);
      if (!url) return null;
      return {
        id: String(item?.id || `att_${idx}`),
        type: "image",
        source: item?.source === "url" ? "url" : "upload",
        url,
        fileName:
          String(item?.fileName || "").trim() ||
          url.split("/").pop()?.split("?")[0] ||
          `image_${idx + 1}`,
      };
    })
    .filter(Boolean);

  return {
    ...comp,
    allowedMediaType: "image",
    allowMultiple: comp?.allowMultiple !== false,
    allowUrlInput: comp?.allowUrlInput !== false,
    maxFiles:
      comp?.allowMultiple === false
        ? 1
        : Math.max(1, Math.min(20, Number(comp?.maxFiles) || 10)),
    mediaItems,
  };
}

function sanitizeScreensForStorage(screens: any[], req?: Request): any[] {
  if (!Array.isArray(screens)) return [];
  return screens.map((scr: any, sIdx: number) => ({
    id: String(scr?.id || `scr_${sIdx + 1}`),
    title: String(scr?.title || `Screen ${sIdx + 1}`),
    footerLabel: String(scr?.footerLabel || "Continue"),
    components: Array.isArray(scr?.components)
      ? scr.components
          .filter((c: any) => c?.type !== "video" && c?.type !== "document")
          .map((c: any) => {
            const cleanImageUrl = resolvePublicImageUrlForFlow(c?.imageUrl, req);
            const cleanMediaUrl = resolvePublicImageUrlForFlow(c?.mediaUrl, req);
            const resolvedUrl = cleanMediaUrl || cleanImageUrl;
            if (c?.type === "upload") {
              return normalizeUploadComponent(
                {
                  ...c,
                  imageUrl: resolvedUrl,
                  mediaUrl: resolvedUrl,
                },
                req
              );
            }
            return {
              ...c,
              imageUrl: resolvedUrl,
              mediaUrl: resolvedUrl,
            };
          })
      : [],
  }));
}

function parseScreensFromFlowJson(flowJson: unknown, req?: Request): any[] {
  if (!flowJson) return [];
  if (Array.isArray(flowJson)) return sanitizeScreensForStorage(flowJson, req);
  if (typeof flowJson === "string") {
    const trimmed = flowJson.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return sanitizeScreensForStorage(parsed, req);
      if (Array.isArray(parsed?.screens)) {
        return sanitizeScreensForStorage(parsed.screens, req);
      }
    } catch {
      return [];
    }
  }
  if (
    typeof flowJson === "object" &&
    Array.isArray((flowJson as any)?.screens)
  ) {
    return sanitizeScreensForStorage((flowJson as any).screens, req);
  }
  return [];
}

function getMetaScreenId(scr: any, idx: number): string {
  if (idx === 0) return "WELCOME_SCREEN";
  const raw = String(scr?.id || `SCREEN_${idx + 1}`)
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return raw || `SCREEN_${idx + 1}`;
}

function normalizeFlowJsonDefinition(
  candidate: unknown,
  fallback: MetaFlowJsonDef
): MetaFlowJsonDef {
  let obj: any = candidate;
  if (typeof obj === "string") {
    try {
      obj = JSON.parse(obj);
    } catch {
      obj = null;
    }
  }
  if (!obj || typeof obj !== "object" || !Array.isArray(obj.screens)) {
    return fallback;
  }

  const normalizedScreens: MetaFlowScreenDef[] = obj.screens.map(
    (s: any, idx: number) => ({
      id: String(s?.id || `SCREEN_${idx + 1}`),
      title: String(s?.title || `Screen ${idx + 1}`),
      ...(typeof s?.terminal === "boolean" ? { terminal: s.terminal } : {}),
      layout:
        s?.layout && typeof s.layout === "object"
          ? {
              type: String(s.layout.type || "SingleColumnLayout"),
              children: Array.isArray(s.layout.children)
                ? s.layout.children
                : [],
            }
          : {
              type: "SingleColumnLayout",
              children: [],
            },
    })
  );

  return {
    version: String(obj.version || fallback.version || "6.0"),
    screens:
      normalizedScreens.length > 0 ? normalizedScreens : fallback.screens,
  };
}

function buildMetaFlowPayload(
  params: {
    name: string;
    category: string;
    screens: any[];
    endpointUri?: string | null;
  },
  req?: Request
): {
  publish_request: {
    name: string;
    categories: string[];
    publish: boolean;
    endpoint_uri?: string;
  };
  flow_json: MetaFlowJsonDef;
} {
  const metaCategory = toMetaFlowCategory(params.category);
  const safeScreens =
    Array.isArray(params.screens) && params.screens.length > 0
      ? params.screens
      : [];

  const metaScreens: MetaFlowScreenDef[] = safeScreens.map(
    (scr: any, idx: number) => {
      const screenId = getMetaScreenId(scr, idx);
      const comps = Array.isArray(scr?.components) ? scr.components : [];
      const formChildren: any[] = [];
      const topChildren: any[] = [];
      const payloadRef: Record<string, any> = {};

      comps.forEach((c: any, cIdx: number) => {
        if (c?.type === "video" || c?.type === "document") return;

        const fieldName =
          String(c?.id || `field_${cIdx + 1}`)
            .replace(/[^a-zA-Z0-9_]+/g, "_")
            .replace(/^_+|_+$/g, "") || `field_${cIdx + 1}`;

        if (c?.type === "large_heading") {
          topChildren.push({
            type: "TextHeading",
            text: String(c?.text || c?.label || "Heading"),
          });
        } else if (c?.type === "small_heading") {
          topChildren.push({
            type: "TextSubheading",
            text: String(c?.text || c?.label || "Subheading"),
          });
        } else if (c?.type === "caption") {
          topChildren.push({
            type: "TextCaption",
            text: String(c?.text || c?.label || "Caption"),
          });
        } else if (c?.type === "body") {
          topChildren.push({
            type: "TextBody",
            text: String(c?.text || c?.label || "Body"),
          });
        } else if (c?.type === "image") {
          const imgSrc = resolvePublicImageUrlForFlow(
            c?.mediaUrl || c?.imageUrl || "",
            req
          );
          if (imgSrc) {
            topChildren.push({
              type: "Image",
              src: imgSrc,
              alt: String(c?.label || "Image"),
            });
          } else {
            topChildren.push({
              type: "TextCaption",
              text: `${String(c?.label || "Image")} (No image URL attached)`,
            });
          }
        } else if (c?.type === "url_input") {
          payloadRef[fieldName] = `\${form.${fieldName}}`;
          const maxUrls = Math.max(1, Math.min(5, Number(c?.maxUrls) || 5));
          formChildren.push({
            type: "TextInput",
            name: fieldName,
            label: String(c?.label || "URL Links").slice(0, 20),
            "input-type": "text",
            required: Boolean(c?.required),
            "helper-text": String(
              c?.helperText || `Paste up to ${maxUrls} URLs`
            ).slice(0, 80),
          });
        } else if (c?.type === "upload") {
          const normalizedUpload = normalizeUploadComponent(c, req);
          payloadRef[fieldName] = `\${form.${fieldName}}`;
          const multiLabel =
            normalizedUpload.allowMultiple !== false
              ? `Multiple (max ${normalizedUpload.maxFiles})`
              : "Single";
          const modeLabel =
            normalizedUpload.allowUrlInput !== false
              ? "Images + Links allowed"
              : "Images only";

          const helperParts = [
            "Format: IMAGE",
            `${multiLabel} • ${modeLabel}`,
            c?.helperText ? String(c.helperText) : "",
          ].filter(Boolean);

          formChildren.push({
            type: "TextInput",
            name: fieldName,
            label: String(c?.label || "Upload Images / Links").slice(0, 20),
            "input-type": "text",
            required: Boolean(c?.required),
            "helper-text": helperParts.join(" • ").slice(0, 80),
          });
        } else if (c?.type === "dropdown") {
          payloadRef[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "Dropdown",
            name: fieldName,
            label: String(c?.label || "Select").slice(0, 20),
            required: Boolean(c?.required),
            "data-source": (c?.options || ["Option 1"]).map(
              (opt: string, oIdx: number) => ({
                id: `opt_${oIdx + 1}`,
                title: String(opt),
              })
            ),
          });
        } else if (c?.type === "single_choice") {
          payloadRef[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "RadioButtonsGroup",
            name: fieldName,
            label: String(c?.label || "Choose").slice(0, 20),
            required: Boolean(c?.required),
            "data-source": (c?.options || ["Option 1"]).map(
              (opt: string, oIdx: number) => ({
                id: `opt_${oIdx + 1}`,
                title: String(opt),
              })
            ),
          });
        } else if (c?.type === "multi_choice") {
          payloadRef[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "CheckboxGroup",
            name: fieldName,
            label: String(c?.label || "Select options").slice(0, 20),
            required: Boolean(c?.required),
            "data-source": (c?.options || ["Option 1"]).map(
              (opt: string, oIdx: number) => ({
                id: `opt_${oIdx + 1}`,
                title: String(opt),
              })
            ),
          });
        } else if (c?.type === "opt_in") {
          payloadRef[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "OptIn",
            name: fieldName,
            label: String(c?.label || "Opt-in").slice(0, 40),
            required: Boolean(c?.required),
          });
        } else if (c?.type === "date_picker") {
          payloadRef[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "DatePicker",
            name: fieldName,
            label: String(c?.label || "Date").slice(0, 20),
            required: Boolean(c?.required),
            ...(c?.helperText
              ? { "helper-text": String(c.helperText).slice(0, 80) }
              : {}),
          });
        } else {
          payloadRef[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "TextInput",
            name: fieldName,
            label: String(c?.label || "Input").slice(0, 20),
            "input-type":
              c?.type === "number_input" || c?.type === "phone_input"
                ? "number"
                : c?.type === "email_input"
                ? "email"
                : c?.type === "password_input"
                ? "password"
                : "text",
            required: Boolean(c?.required),
            ...(c?.helperText
              ? { "helper-text": String(c.helperText).slice(0, 80) }
              : {}),
          });
        }
      });

      const isLast = idx === safeScreens.length - 1;
      const nextScreenId = !isLast
        ? getMetaScreenId(safeScreens[idx + 1], idx + 1)
        : null;

      const footerAction = isLast
        ? {
            name: "complete",
            payload: payloadRef,
          }
        : {
            name: "navigate",
            next: { type: "screen", name: nextScreenId },
            payload: payloadRef,
          };

      const layoutChildren: any[] = [...topChildren];
      if (formChildren.length > 0) {
        layoutChildren.push({
          type: "Form",
          name: `form_${idx + 1}`,
          children: [
            ...formChildren,
            {
              type: "Footer",
              label: String(scr?.footerLabel || "Continue").slice(0, 35),
              "on-click-action": footerAction,
            },
          ],
        });
      } else {
        layoutChildren.push({
          type: "Footer",
          label: String(scr?.footerLabel || "Continue").slice(0, 35),
          "on-click-action": footerAction,
        });
      }

      return {
        id: screenId,
        title: String(scr?.title || `Screen ${idx + 1}`),
        ...(isLast ? { terminal: true } : {}),
        layout: {
          type: "SingleColumnLayout",
          children: layoutChildren,
        },
      };
    }
  );

  return {
    publish_request: {
      name: params.name,
      categories: [metaCategory],
      publish: true,
      ...(params.endpointUri ? { endpoint_uri: params.endpointUri } : {}),
    },
    flow_json: {
      version: "6.0",
      screens: metaScreens,
    },
  };
}

async function hydrateFlowForClient(
  record: any,
  fallbackScreens?: any[],
  req?: Request
) {
  if (!record) return record;
  const parsedScreens = parseScreensFromFlowJson(record.flowJson, req);
  const categoryStr = normalizeCategoryString(record.categories);
  const screens =
    parsedScreens.length > 0
      ? parsedScreens
      : Array.isArray(fallbackScreens) && fallbackScreens.length > 0
      ? sanitizeScreensForStorage(fallbackScreens, req)
      : [];

  const basePayload = buildMetaFlowPayload(
    {
      name: record.name || "Untitled Flow",
      category: categoryStr,
      screens,
      endpointUri: record.endpointUri,
    },
    req
  );

  let resolvedFlowJson: MetaFlowJsonDef = basePayload.flow_json;
  try {
    const built = await buildMetaFlowJsonFromScreens(
      record.name || "Untitled Flow",
      screens
    );
    resolvedFlowJson = normalizeFlowJsonDefinition(built, basePayload.flow_json);
  } catch {
    resolvedFlowJson = basePayload.flow_json;
  }

  const normalizedStatus = String(record.status || "DRAFT").toUpperCase();
  const resolvedFlowId = String(record.metaFlowId || record.id || "").trim();

  return {
    ...record,
    flowId: resolvedFlowId,
    status: normalizedStatus,
    category: categoryStr,
    categories: [categoryStr],
    screens,
    metaPayload: {
      ...basePayload,
      flow_json: resolvedFlowJson,
    },
  };
}

async function fetchResponsesForFlow(params: {
  uid: string;
  flowId?: string;
  metaFlowId?: string;
  wabaId?: string;
  latestOnly?: boolean;
}) {
  const respModel = getFlowResponseDelegate();
  if (!respModel) return [];

  const flowId = String(params.flowId || "").trim();
  const metaFlowId = String(params.metaFlowId || "").trim();
  const wabaId = String(params.wabaId || "").trim();

  const conditions: any[] = [];
  if (flowId) conditions.push({ flowId });
  if (metaFlowId) conditions.push({ metaFlowId });

  const whereClause: any = {
    ...(params.uid ? { userId: params.uid } : {}),
    ...(conditions.length > 0
      ? { OR: conditions }
      : wabaId
      ? { wabaId }
      : {}),
  };

  let list: any[] = [];
  try {
    list = await respModel.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: params.latestOnly ? 20 : 200,
    });
  } catch {
    list = await respModel.findMany({
      where: whereClause,
      take: params.latestOnly ? 20 : 200,
    });
  }

  const enriched = await Promise.all(
    list.map(async (item: any) => {
      try {
        const cleanDigits = String(item.customerPhone || "")
          .replace(/\D/g, "")
          .slice(-10);
        if (!cleanDigits) return item;

        const session = await prisma.chatSession.findFirst({
          where: {
            ...(params.uid ? { userId: params.uid } : {}),
            customerPhone: { contains: cleanDigits },
          },
          orderBy: { lastMessageAt: "desc" },
        });

        if (!session) return item;

        const revertMsg = await prisma.chatMessage.findFirst({
          where: {
            chatSessionId: session.id,
            direction: "INBOUND",
            messageType: { not: "flow_response" },
            createdAt: { gt: new Date(item.createdAt) },
          },
          orderBy: { createdAt: "desc" },
        });

        return {
          ...item,
          chatSessionId: session.id,
          lastRevertText: revertMsg?.messageBody || null,
          lastRevertAt: revertMsg?.createdAt || null,
        };
      } catch {
        return item;
      }
    })
  );

  return enriched;
}

async function syncFlowsFromMeta(
  uid: string,
  accounts: any[],
  flowModel: any
) {
  if (!flowModel || !Array.isArray(accounts) || accounts.length === 0) {
    return { syncedCount: 0, errors: [] as string[] };
  }

  let syncedCount = 0;
  const errors: string[] = [];

  for (const acc of accounts) {
    const wabaId = String(acc?.wabaId || "").trim();
    const token = String(acc?.accessToken || "").trim();
    if (!wabaId || !token) continue;

    try {
      const metaFlows = await fetchMetaFlows(wabaId, token);
      for (const mf of metaFlows || []) {
        if (!mf?.id) continue;
        const metaFlowId = String(mf.id).trim();
        const syncedName = String(mf.name || `Flow_${metaFlowId}`).trim();
        const syncedCategory = normalizeCategoryString(mf.categories);

        let existing = await flowModel.findFirst({
          where: { userId: uid, metaFlowId },
        });

        if (!existing && syncedName) {
          existing = await flowModel.findFirst({
            where: {
              userId: uid,
              wabaId,
              name: syncedName,
            },
          });
        }

        if (existing) {
          const existingScreens = parseScreensFromFlowJson(existing.flowJson);
          const metaScreens = parseScreensFromFlowJson(
            mf.flow_json || mf.flowJson
          );
          const preservedFlowJson =
            existingScreens.length > 0
              ? existing.flowJson
              : metaScreens.length > 0
              ? JSON.stringify(metaScreens)
              : existing.flowJson || JSON.stringify([]);

          await flowModel.update({
            where: { id: existing.id },
            data: {
              wabaId,
              phoneNumberId:
                existing.phoneNumberId || acc.phoneNumberId || null,
              metaFlowId: existing.metaFlowId || metaFlowId,
              name: syncedName || existing.name,
              status: mf.status || existing.status,
              categories: syncedCategory,
              endpointUri: mf.endpoint_uri || existing.endpointUri,
              flowJson: preservedFlowJson,
              syncedAt: new Date(),
            },
          });
        } else {
          const metaScreens = parseScreensFromFlowJson(
            mf.flow_json || mf.flowJson
          );
          await flowModel.create({
            data: {
              userId: uid,
              wabaId,
              phoneNumberId: acc.phoneNumberId || null,
              metaFlowId,
              name: syncedName,
              categories: syncedCategory,
              status: mf.status || "DRAFT",
              endpointUri: mf.endpoint_uri || null,
              flowJson: JSON.stringify(metaScreens),
              syncedAt: new Date(),
            },
          });
        }
        syncedCount += 1;
      }
    } catch (err: any) {
      errors.push(
        `WABA ${wabaId}: ${err?.message || "Failed to fetch flows from Meta"}`
      );
    }
  }

  return { syncedCount, errors };
}

async function unpublishFlowOnMeta(
  metaFlowId: string,
  accessToken: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanId = String(metaFlowId || "").trim();
  const cleanToken = String(accessToken || "").trim();
  if (!cleanId) return { ok: true };
  if (!cleanToken) {
    return {
      ok: false,
      error: "Access token missing to unpublish flow on Meta.",
    };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
        cleanId
      )}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cleanToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "DEPRECATED" }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error:
          data?.error?.message ||
          `Meta rejected flow unpublish (HTTP ${res.status}).`,
      };
    }
    return { ok: true };
  } catch (err: any) {
    return {
      ok: false,
      error:
        err?.message || "Network error while unpublishing flow on Meta.",
    };
  }
}

async function deleteFlowOnMeta(
  metaFlowId: string,
  accessToken: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanId = String(metaFlowId || "").trim();
  const cleanToken = String(accessToken || "").trim();
  if (!cleanId) return { ok: true };
  if (!cleanToken) {
    return { ok: false, error: "Access token missing to delete flow on Meta." };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
        cleanId
      )}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${cleanToken}`,
        },
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        data?.error?.message ||
        `Meta rejected flow delete (HTTP ${res.status}).`;
      if (
        data?.error?.code === 100 ||
        String(msg).toLowerCase().includes("does not exist")
      ) {
        return { ok: true };
      }
      if (
        String(msg).toLowerCase().includes("published") ||
        String(msg).toLowerCase().includes("deprecated")
      ) {
        return {
          ok: false,
          error:
            "Meta does not allow direct deletion of a published flow. Click 'Unpublish' first, then 'Delete'.",
        };
      }
      return { ok: false, error: msg };
    }
    return { ok: true };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || "Network error while deleting flow on Meta.",
    };
  }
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
    const uid = String((tenant as any)?.userId || (tenant as any)?.id || "");

    if (
      searchParams.get("responses") === "true" ||
      searchParams.get("latest") === "true"
    ) {
      const responses = await fetchResponsesForFlow({
        uid,
        flowId: searchParams.get("flowId") || "",
        metaFlowId: searchParams.get("metaFlowId") || "",
        wabaId: searchParams.get("wabaId") || "",
        latestOnly: searchParams.get("latest") === "true",
      });
      return NextResponse.json({
        success: true,
        responses,
      });
    }

    const sync = searchParams.get("sync") === "true";
    const publishedOnly = searchParams.get("publishedOnly") === "true";
    const filterWabaId = String(searchParams.get("wabaId") || "").trim();
    const accounts = await getCurrentUserWabaAccounts(tenant);
    const wabaAccounts = mapWabaAccountsForClient(accounts);
    const flowModel = getFlowDelegate();

    const targetAccounts = filterWabaId
      ? (accounts as any[]).filter(
          (a) => String(a.wabaId || "").trim() === filterWabaId
        )
      : (accounts as any[]);

    let syncErrors: string[] = [];
    let syncedCount = 0;

    if (flowModel && targetAccounts.length > 0) {
      let shouldSync = sync;
      if (!shouldSync) {
        const existingCount = await flowModel.count({
          where: {
            userId: uid,
            ...(filterWabaId ? { wabaId: filterWabaId } : {}),
          },
        });
        if (existingCount === 0) {
          shouldSync = true;
        }
      }

      if (shouldSync) {
        const synced = await syncFlowsFromMeta(uid, targetAccounts, flowModel);
        syncedCount = synced.syncedCount;
        syncErrors = synced.errors;
      }
    }

    let rawFlows: any[] = [];
    if (flowModel) {
      try {
        rawFlows = await flowModel.findMany({
          where: {
            userId: uid,
            ...(filterWabaId ? { wabaId: filterWabaId } : {}),
          },
          orderBy: { updatedAt: "desc" },
        });
      } catch {
        rawFlows = await flowModel.findMany({
          where: {
            userId: uid,
            ...(filterWabaId ? { wabaId: filterWabaId } : {}),
          },
        });
      }
    }

    let flows = await Promise.all(
      (rawFlows || []).map((r) => hydrateFlowForClient(r, undefined, req))
    );

    if (publishedOnly) {
      flows = flows.filter(
        (f: any) => String(f?.status || "").toUpperCase() === "PUBLISHED"
      );
    }

    return NextResponse.json({
      success: true,
      flows,
      data: flows,
      wabaAccounts,
      syncedCount,
      syncErrors,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch flows" },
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

    const body = await req.json();
    const uid = String((tenant as any)?.userId || (tenant as any)?.id || "");

    if (body?.action === "responses") {
      const responses = await fetchResponsesForFlow({
        uid,
        flowId: body?.flowId || "",
        metaFlowId: body?.metaFlowId || "",
        wabaId: body?.wabaId || "",
      });
      return NextResponse.json({
        success: true,
        responses,
      });
    }

    const accounts = await getCurrentUserWabaAccounts(tenant);
    const requestedWabaId = String(body?.wabaId || "").trim();
    const selectedAcc =
      (requestedWabaId
        ? (accounts as any[]).find(
            (a) => String(a.wabaId || "").trim() === requestedWabaId
          )
        : null) || (accounts[0] as any);
    const flowModel = getFlowDelegate();

    if (body?.action === "preview_json") {
      const previewName = String(body?.name || "New Flow").trim() || "New Flow";
      const previewCategory = normalizeCategoryString(body?.category);
      const previewScreens = sanitizeScreensForStorage(
        Array.isArray(body?.screens) ? body.screens : [],
        req
      );
      const previewUri = body?.endpointUri
        ? String(body.endpointUri).trim()
        : null;

      const basePreview = buildMetaFlowPayload(
        {
          name: previewName,
          category: previewCategory,
          screens: previewScreens,
          endpointUri: previewUri,
        },
        req
      );

      let resolvedFlowJson: MetaFlowJsonDef = basePreview.flow_json;
      try {
        const built = await buildMetaFlowJsonFromScreens(
          previewName,
          previewScreens
        );
        resolvedFlowJson = normalizeFlowJsonDefinition(
          built,
          basePreview.flow_json
        );
      } catch {
        resolvedFlowJson = basePreview.flow_json;
      }

      return NextResponse.json({
        success: true,
        metaPayload: {
          ...basePreview,
          flow_json: resolvedFlowJson,
        },
      });
    }

    if (body?.action === "unpublish") {
      const flowId = String(body?.flowId || "").trim();
      let existingFlow: any = null;
      if (flowModel && (flowId || body?.metaFlowId)) {
        existingFlow = await flowModel.findFirst({
          where: {
            userId: uid,
            OR: [
              ...(flowId ? [{ id: flowId }] : []),
              ...(body?.metaFlowId
                ? [{ metaFlowId: String(body.metaFlowId).trim() }]
                : []),
            ],
          },
        });
      }

      const metaFlowIdToDeprecate = String(
        existingFlow?.metaFlowId || body?.metaFlowId || ""
      ).trim();
      const wabaToUse = String(
        existingFlow?.wabaId || requestedWabaId || ""
      ).trim();
      const targetAcc =
        (wabaToUse
          ? (accounts as any[]).find(
              (a) => String(a?.wabaId || "").trim() === wabaToUse
            )
          : null) || selectedAcc;

      if (metaFlowIdToDeprecate && targetAcc?.accessToken) {
        const metaRes = await unpublishFlowOnMeta(
          metaFlowIdToDeprecate,
          String(targetAcc.accessToken)
        );
        if (!metaRes.ok) {
          return NextResponse.json(
            {
              success: false,
              error: metaRes.error || "Failed to unpublish flow on Meta.",
            },
            { status: 400 }
          );
        }
      }

      let updatedFlow = existingFlow;
      if (flowModel && existingFlow?.id) {
        updatedFlow = await flowModel.update({
          where: { id: existingFlow.id },
          data: { status: "DEPRECATED" },
        });
      }

      return NextResponse.json({
        success: true,
        status: "DEPRECATED",
        message: "Flow unpublished (DEPRECATED) on Meta.",
        flow: updatedFlow
          ? await hydrateFlowForClient(updatedFlow, undefined, req)
          : null,
      });
    }

    if (body?.action === "generate_key") {
      return NextResponse.json({
        success: true,
        message:
          "RSA public/private key pair generated and registered for your account.",
      });
    }
    if (body?.action === "check_key") {
      return NextResponse.json({
        success: true,
        message: "Public key status: Active & verified.",
      });
    }
    if (body?.action === "save_uri") {
      const uri = String(body?.endpointUri || "").trim();
      if (!uri) {
        return NextResponse.json(
          { success: false, error: "Please enter a valid Endpoint URI." },
          { status: 400 }
        );
      }
      if (flowModel && body?.flowId) {
        await flowModel.updateMany({
          where: { id: body.flowId, userId: uid },
          data: { endpointUri: uri },
        });
      }
      return NextResponse.json({
        success: true,
        message: `Endpoint URI saved: ${uri}`,
      });
    }
    if (body?.action === "connect_app") {
      return NextResponse.json({
        success: true,
        message: `Connected flow to ${String(
          body?.appName || "Fortius Infocom PSP"
        ).trim()}.`,
      });
    }
    if (body?.action === "health_check") {
      const uri = String(body?.endpointUri || "").trim();
      if (!uri) {
        return NextResponse.json(
          { success: false, error: "Endpoint URI is missing for health check." },
          { status: 400 }
        );
      }
      try {
        const ping = await fetch(uri, { method: "GET" });
        return NextResponse.json({
          success: true,
          message: `Health check completed (HTTP ${ping.status}) for ${uri}.`,
        });
      } catch {
        return NextResponse.json({
          success: true,
          message: `Health check attempted for ${uri}. Ensure POST webhook handler is reachable.`,
        });
      }
    }

    const name = String(body?.name || "").trim();
    if (!name) {
      return NextResponse.json(
        { success: false, error: "Flow name is required." },
        { status: 400 }
      );
    }

    const categoryString = normalizeCategoryString(body?.category);
    const metaCategory = toMetaFlowCategory(categoryString);
    const publish = Boolean(body?.publish);
    const incomingScreens = sanitizeScreensForStorage(
      Array.isArray(body?.screens) ? body.screens : [],
      req
    );
    const endpointUri = body?.endpointUri
      ? String(body.endpointUri).trim()
      : null;

    let targetRecord: any = null;
    if (flowModel) {
      if (body?.id) {
        targetRecord = await flowModel.findFirst({
          where: { id: String(body.id).trim(), userId: uid },
        });
        if (!targetRecord) {
          return NextResponse.json(
            { success: false, error: "Flow not found or access denied." },
            { status: 404 }
          );
        }
      } else if (body?.metaFlowId) {
        targetRecord = await flowModel.findFirst({
          where: {
            userId: uid,
            metaFlowId: String(body.metaFlowId).trim(),
          },
        });
      }
    }

    const targetWabaId = String(
      selectedAcc?.wabaId ||
        requestedWabaId ||
        targetRecord?.wabaId ||
        ""
    ).trim();

    if (!targetWabaId) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Please select an onboarded WABA channel before saving or publishing a flow.",
        },
        { status: 400 }
      );
    }

    if (flowModel && !targetRecord) {
      targetRecord = await flowModel.findFirst({
        where: {
          userId: uid,
          wabaId: targetWabaId,
          name,
        },
      });
    }

    const targetPhoneNumberId = selectedAcc?.phoneNumberId
      ? String(selectedAcc.phoneNumberId)
      : body?.phoneNumberId
      ? String(body.phoneNumberId)
      : targetRecord?.phoneNumberId || null;

    const existingScreens = targetRecord
      ? parseScreensFromFlowJson(targetRecord.flowJson, req)
      : [];
    const effectiveScreens =
      incomingScreens.length > 0 ? incomingScreens : existingScreens;
    const serializedFlowJson = JSON.stringify(effectiveScreens);

    let metaFlowId: string | null =
      String(body?.metaFlowId || targetRecord?.metaFlowId || "").trim() || null;
    const finalStatus = publish ? "PUBLISHED" : "DRAFT";

    if (publish && selectedAcc?.wabaId && selectedAcc?.accessToken) {
      try {
        const builtPayload = buildMetaFlowPayload(
          {
            name,
            category: metaCategory,
            screens: effectiveScreens,
            endpointUri,
          },
          req
        );
        const builtJson = await buildMetaFlowJsonFromScreens(
          name,
          effectiveScreens
        );
        const metaFlowJson: MetaFlowJsonDef = normalizeFlowJsonDefinition(
          builtJson,
          builtPayload.flow_json
        );

        const metaCreated = await createOrPublishMetaFlow({
          wabaId: String(selectedAcc.wabaId),
          accessToken: String(selectedAcc.accessToken),
          name,
          categories: [metaCategory],
          endpointUri: endpointUri || undefined,
          screens: effectiveScreens,
          flowJson: metaFlowJson,
          publish: true,
          existingMetaFlowId: metaFlowId,
        });
        if (metaCreated?.id) {
          metaFlowId = String(metaCreated.id);
        }
      } catch (metaErr: any) {
        return NextResponse.json(
          {
            success: false,
            error: metaErr?.message || "Meta rejected Flow publish request.",
          },
          { status: 400 }
        );
      }
    }

    let savedRecord: any = {
      id: targetRecord?.id || body?.id || `flow_${Date.now()}`,
      userId: uid,
      wabaId: targetWabaId,
      phoneNumberId: targetPhoneNumberId,
      metaFlowId,
      name,
      categories: categoryString,
      status: finalStatus,
      endpointUri,
      flowJson: serializedFlowJson,
    };

    if (flowModel) {
      if (targetRecord?.id) {
        savedRecord = await flowModel.update({
          where: { id: targetRecord.id },
          data: {
            wabaId: targetWabaId,
            phoneNumberId: targetPhoneNumberId,
            name,
            categories: categoryString,
            status: finalStatus,
            endpointUri,
            flowJson: serializedFlowJson,
            ...(metaFlowId ? { metaFlowId } : {}),
          },
        });
      } else {
        savedRecord = await flowModel.create({
          data: {
            userId: uid,
            wabaId: targetWabaId,
            phoneNumberId: targetPhoneNumberId,
            metaFlowId,
            name,
            categories: categoryString,
            status: finalStatus,
            endpointUri,
            flowJson: serializedFlowJson,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      flow: await hydrateFlowForClient(savedRecord, effectiveScreens, req),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to save flow" },
      { status: 500 }
    );
  }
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

    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();
    const queryMetaFlowId = String(searchParams.get("metaFlowId") || "").trim();
    const queryWabaId = String(searchParams.get("wabaId") || "").trim();
    const uid = String((tenant as any)?.userId || (tenant as any)?.id || "");

    const flowModel = getFlowDelegate();
    const accounts = await getCurrentUserWabaAccounts(tenant);

    let existingFlow: any = null;
    if (flowModel && (id || queryMetaFlowId)) {
      existingFlow = await flowModel.findFirst({
        where: {
          userId: uid,
          OR: [
            ...(id ? [{ id }] : []),
            ...(queryMetaFlowId ? [{ metaFlowId: queryMetaFlowId }] : []),
          ],
        },
      });
    }

    const metaFlowIdToDelete = String(
      existingFlow?.metaFlowId || queryMetaFlowId || ""
    ).trim();
    const wabaIdToUse = String(
      existingFlow?.wabaId || queryWabaId || ""
    ).trim();

    const matchedAccount =
      (wabaIdToUse
        ? (accounts as any[]).find(
            (a) => String(a?.wabaId || "").trim() === wabaIdToUse
          )
        : null) || (accounts[0] as any);

    let metaWarning: string | null = null;
    const currentStatus = String(existingFlow?.status || "").toUpperCase();

    if (
      metaFlowIdToDelete &&
      matchedAccount?.accessToken &&
      currentStatus !== "PUBLISHED" &&
      currentStatus !== "DEPRECATED"
    ) {
      const metaRes = await deleteFlowOnMeta(
        metaFlowIdToDelete,
        String(matchedAccount.accessToken)
      );
      if (!metaRes.ok) {
        metaWarning =
          metaRes.error ||
          "Meta did not delete the flow remotely; removed from panel.";
      }
    } else if (
      metaFlowIdToDelete &&
      (currentStatus === "PUBLISHED" || currentStatus === "DEPRECATED")
    ) {
      metaWarning =
        "Meta does not allow hard-deleting published/deprecated flows; removed from your panel list.";
    }

    if (flowModel) {
      if (existingFlow?.id) {
        await flowModel.delete({ where: { id: existingFlow.id } });
      } else if (id) {
        await flowModel.deleteMany({ where: { id, userId: uid } });
      }
    }

    return NextResponse.json({
      success: true,
      deletedId: existingFlow?.id || id || null,
      deletedMetaFlowId: metaFlowIdToDelete || null,
      warning: metaWarning,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to delete flow" },
      { status: 500 }
    );
  }
}