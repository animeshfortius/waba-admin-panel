import fs from "fs/promises";
import path from "path";

const GRAPH_BASE = `https://graph.facebook.com/${
  process.env.META_GRAPH_VERSION || "v21.0"
}`;

function cleanId(value: string): string {
  return String(value || "")
    .replace(/^PHONE_/i, "")
    .trim();
}

function toAlphaUnderscoreUpper(raw: string, fallback: string): string {
  const cleaned = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
  return cleaned || fallback;
}

function toAlphaUnderscoreLower(raw: string, fallback: string): string {
  const cleaned = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
  return cleaned || fallback;
}

function indexToAlpha(idx: number): string {
  let n = Math.max(0, idx);
  let out = "";
  do {
    out = String.fromCharCode(97 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

function sanitizeKeyName(raw: string, fallback: string): string {
  const cleaned = toAlphaUnderscoreLower(raw, fallback);
  const finalKey = /^[a-z]/.test(cleaned) ? cleaned : `f_${cleaned}`;
  return finalKey.slice(0, 40);
}

function extractMetaErrorMessage(data: any, fallback: string): string {
  const detailsArray = Array.isArray(data?.error?.error_data?.details)
    ? data.error.error_data.details
        .map((d: any) => d?.message || d?.error_msg || "")
        .filter(Boolean)
        .join(" | ")
    : "";
  return (
    detailsArray ||
    data?.error?.error_user_msg ||
    data?.error?.message ||
    fallback
  );
}

function toFullPublicUrl(rawUrl: string): string {
  const cleaned = String(rawUrl || "").trim();
  if (!cleaned || cleaned.startsWith("data:")) return "";
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned.replace(/^http:\/\//i, "https://");
  }
  const base = String(
    process.env.NEXT_PUBLIC_APP_URL ||
      process.env.APP_URL ||
      "https://fortiuswaba.chickenkiller.com"
  )
    .trim()
    .replace(/\/+$/, "");
  const pathPart = cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
  return `${base}${pathPart}`;
}

function extractRawBase64(value: string): string {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  const match = trimmed.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/i);
  const raw = match ? match[1] : trimmed;
  const compact = raw.replace(/\s+/g, "");
  if (compact.length < 16 || !/^[A-Za-z0-9+/=]+$/.test(compact)) {
    return "";
  }
  return compact;
}

async function resolveImageBase64Src(rawSource: unknown): Promise<string> {
  const rawStr = String(rawSource || "").trim();
  if (!rawStr) return "";

  const directBase64 = extractRawBase64(rawStr);
  if (directBase64) {
    return directBase64;
  }

  let pathname = "";
  if (/^https?:\/\//i.test(rawStr)) {
    try {
      pathname = new URL(rawStr.replace(/^http:\/\//i, "https://")).pathname;
    } catch {
      pathname = "";
    }
  } else if (rawStr.startsWith("/")) {
    pathname = rawStr.split("?")[0] || "";
  }

  // Try reading local uploaded file from disk first
  if (pathname) {
    const cleanRelPath = pathname.replace(/^\/+/, "");
    const candidateDiskPaths = [
      path.join(process.cwd(), "public", cleanRelPath),
      path.join(process.cwd(), cleanRelPath),
      path.join(process.cwd(), "uploads", path.basename(cleanRelPath)),
      path.join(process.cwd(), "public", "uploads", path.basename(cleanRelPath)),
    ];

    for (const diskPath of candidateDiskPaths) {
      try {
        const buf = await fs.readFile(diskPath);
        if (buf && buf.length > 0) {
          return buf.toString("base64");
        }
      } catch {
        // Try next candidate path
      }
    }
  }

  // Fallback to fetching public URL over HTTPS
  const publicUrl = toFullPublicUrl(rawStr);
  if (publicUrl && /^https:\/\//i.test(publicUrl)) {
    try {
      const res = await fetch(publicUrl, { cache: "no-store" });
      if (res.ok) {
        const contentType = String(
          res.headers.get("content-type") || ""
        ).toLowerCase();
        if (contentType.startsWith("image/") || !contentType) {
          const arrBuf = await res.arrayBuffer();
          const buf = Buffer.from(arrBuf);
          if (buf.length > 0) {
            return buf.toString("base64");
          }
        }
      }
    } catch {
      // Ignore fetch failure and return empty string
    }
  }

  return "";
}

async function sanitizeFlowChildren(children: any[]): Promise<any[]> {
  if (!Array.isArray(children)) return [];
  const result: any[] = [];

  for (const child of children) {
    if (!child || typeof child !== "object") continue;
    if (child.type === "Video" || child.type === "Document") continue;

    if (child.type === "Image") {
      const base64Src = await resolveImageBase64Src(child.src || "");
      if (base64Src) {
        result.push({
          type: "Image",
          src: base64Src,
          ...(child["scale-type"] ? { "scale-type": child["scale-type"] } : {}),
        });
      }
      continue;
    }

    if (child.type === "Form" && Array.isArray(child.children)) {
      result.push({
        ...child,
        children: await sanitizeFlowChildren(child.children),
      });
      continue;
    }

    result.push(child);
  }

  return result;
}

function buildRoutingModelFromScreens(
  screens: any[]
): Record<string, string[]> {
  const model: Record<string, string[]> = {};
  if (!Array.isArray(screens) || screens.length === 0) return model;

  const collectTargets = (nodes: any[], targets: Set<string>) => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue;
      const action = node["on-click-action"];
      if (
        action?.name === "navigate" &&
        action?.next?.type === "screen" &&
        action?.next?.name
      ) {
        targets.add(String(action.next.name));
      }
      if (Array.isArray(node.children)) {
        collectTargets(node.children, targets);
      }
    }
  };

  for (let i = 0; i < screens.length; i++) {
    const scr = screens[i];
    const scrId = String(scr?.id || "").trim();
    if (!scrId) continue;

    const targets = new Set<string>();
    collectTargets(scr?.layout?.children || [], targets);
    if (targets.size === 0 && i < screens.length - 1) {
      const nextId = String(screens[i + 1]?.id || "").trim();
      if (nextId) targets.add(nextId);
    }
    model[scrId] = Array.from(targets);
  }

  return model;
}

async function sanitizeMetaFlowJson(
  rawJson: Record<string, any>
): Promise<Record<string, any>> {
  const screens = Array.isArray(rawJson?.screens) ? rawJson.screens : [];
  const sanitizedScreens = await Promise.all(
    screens.map(async (scr: any) => ({
      ...scr,
      layout: scr?.layout
        ? {
            ...scr.layout,
            children: await sanitizeFlowChildren(scr.layout.children || []),
          }
        : scr?.layout,
    }))
  );

  const routingModel =
    rawJson?.routing_model &&
    typeof rawJson.routing_model === "object" &&
    !Array.isArray(rawJson.routing_model)
      ? rawJson.routing_model
      : buildRoutingModelFromScreens(sanitizedScreens);

  return {
    ...rawJson,
    version: String(rawJson?.version || "6.0"),
    ...(Object.keys(routingModel).length > 0
      ? { routing_model: routingModel }
      : {}),
    screens: sanitizedScreens,
  };
}

export async function buildMetaFlowJsonFromScreens(
  flowTitle: string,
  rawScreens: any[] = []
): Promise<Record<string, any>> {
  const sourceScreens =
    Array.isArray(rawScreens) && rawScreens.length > 0
      ? rawScreens
      : [
          {
            id: "scr_a",
            title: "Screen A",
            footerLabel: "Continue",
            components: [
              {
                id: "cmp_a",
                type: "body",
                label: "Body",
                text: `Welcome to ${String(flowTitle || "Flow").trim() || "Flow"}`,
              },
            ],
          },
        ];

  const usedScreenIds = new Set<string>();

  const metaScreens = await Promise.all(
    sourceScreens.map(async (scr: any, sIdx: number) => {
      const alphaIdx = indexToAlpha(sIdx).toUpperCase();
      let screenId =
        sIdx === 0
          ? "WELCOME_SCREEN"
          : toAlphaUnderscoreUpper(scr?.id, `SCREEN_${alphaIdx}`);

      if (!/^[A-Z]/.test(screenId)) {
        screenId = `SCR_${screenId}`;
      }
      if (usedScreenIds.has(screenId)) {
        screenId = `${screenId}_${alphaIdx}`;
      }
      usedScreenIds.add(screenId);

      const isLastScreen = sIdx === sourceScreens.length - 1;
      const components = Array.isArray(scr?.components) ? scr.components : [];

      const topChildren: any[] = [];
      const formChildren: any[] = [];
      const formPayload: Record<string, string> = {};
      const usedFieldNames = new Set<string>();

      for (let cIdx = 0; cIdx < components.length; cIdx++) {
        const comp = components[cIdx];
        const type = String(comp?.type || "body");
        if (type === "video" || type === "document") continue;

        const alphaTag = `${indexToAlpha(sIdx)}_${indexToAlpha(cIdx)}`;
        const baseName = sanitizeKeyName(
          comp?.name || comp?.label || comp?.id || `field_${alphaTag}`,
          `field_${alphaTag}`
        );
        let fieldName = baseName;
        let suffixCount = 1;
        while (usedFieldNames.has(fieldName)) {
          fieldName = `${baseName.slice(0, 32)}_${indexToAlpha(suffixCount)}`;
          suffixCount += 1;
        }
        usedFieldNames.add(fieldName);

        if (type === "large_heading" || type === "small_heading") {
          topChildren.push({
            type: type === "large_heading" ? "TextHeading" : "TextSubheading",
            text:
              String(comp?.text || comp?.label || "Heading")
                .trim()
                .slice(0, 80) || "Heading",
          });
          continue;
        }

        if (type === "caption") {
          topChildren.push({
            type: "TextCaption",
            text:
              String(comp?.text || comp?.label || "Caption")
                .trim()
                .slice(0, 80) || "Caption",
          });
          continue;
        }

        if (type === "body") {
          topChildren.push({
            type: "TextBody",
            text:
              String(comp?.text || comp?.label || "Body")
                .trim()
                .slice(0, 4096) || "Body",
          });
          continue;
        }

        if (type === "image") {
          const base64Src = await resolveImageBase64Src(
            comp?.mediaUrl || comp?.imageUrl || ""
          );
          if (base64Src) {
            topChildren.push({
              type: "Image",
              src: base64Src,
            });
          } else {
            const fallbackUrl = toFullPublicUrl(
              comp?.mediaUrl || comp?.imageUrl || ""
            );
            topChildren.push({
              type: "TextBody",
              text: `${String(comp?.label || "Image")}${
                fallbackUrl ? `: ${fallbackUrl}` : " (No image attached)"
              }`.slice(0, 4096),
            });
          }
          continue;
        }

        if (type === "url_input") {
          const maxUrls = Math.max(1, Math.min(5, Number(comp?.maxUrls) || 5));
          const helperText = String(
            comp?.helperText || `Paste up to ${maxUrls} URLs (comma or space sep.)`
          )
            .trim()
            .slice(0, 80);

          formPayload[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "TextInput",
            name: fieldName,
            label:
              String(comp?.label || "URL Links")
                .trim()
                .slice(0, 20) || "URL Links",
            "input-type": "text",
            "helper-text": helperText,
            required: Boolean(comp?.required),
          });
          continue;
        }

        if (type === "upload") {
          const maxCount = Math.max(1, Math.min(20, Number(comp?.maxFiles) || 10));
          const helperText = String(
            comp?.helperText ||
              `Paste up to ${maxCount} image URLs or send image in chat`
          )
            .trim()
            .slice(0, 80);

          formPayload[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "TextInput",
            name: fieldName,
            label:
              String(comp?.label || "Image Links")
                .trim()
                .slice(0, 20) || "Image Links",
            "input-type": "text",
            "helper-text": helperText,
            required: Boolean(comp?.required),
          });
          continue;
        }

        if (
          type === "dropdown" ||
          type === "single_choice" ||
          type === "multi_choice"
        ) {
          const rawOpts =
            Array.isArray(comp?.options) && comp.options.length > 0
              ? comp.options
              : ["Option A", "Option B"];
          const dataSource = rawOpts.map((opt: any, oIdx: number) => {
            const optAlpha = indexToAlpha(oIdx);
            return {
              id: `opt_${optAlpha}`,
              title:
                String(opt || `Option ${optAlpha.toUpperCase()}`)
                  .trim()
                  .slice(0, 30) || `Option ${optAlpha.toUpperCase()}`,
            };
          });

          const metaCompType =
            type === "dropdown"
              ? "Dropdown"
              : type === "multi_choice"
              ? "CheckboxGroup"
              : "RadioButtonsGroup";

          formPayload[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: metaCompType,
            name: fieldName,
            label:
              String(comp?.label || "Select")
                .trim()
                .slice(0, 20) || "Select",
            required: Boolean(comp?.required),
            "data-source": dataSource,
          });
          continue;
        }

        if (type === "opt_in") {
          formPayload[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "OptIn",
            name: fieldName,
            label:
              String(comp?.label || "I agree")
                .trim()
                .slice(0, 20) || "I agree",
            required: Boolean(comp?.required),
          });
          continue;
        }

        if (type === "date_picker") {
          formPayload[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "DatePicker",
            name: fieldName,
            label:
              String(comp?.label || "Date")
                .trim()
                .slice(0, 20) || "Date",
            required: Boolean(comp?.required),
          });
          continue;
        }

        if (type === "paragraph_input") {
          formPayload[fieldName] = `\${form.${fieldName}}`;
          formChildren.push({
            type: "TextArea",
            name: fieldName,
            label:
              String(comp?.label || "Details")
                .trim()
                .slice(0, 20) || "Details",
            ...(comp?.helperText
              ? { "helper-text": String(comp.helperText).trim().slice(0, 80) }
              : {}),
            required: Boolean(comp?.required),
          });
          continue;
        }

        const inputType =
          type === "email_input"
            ? "email"
            : type === "phone_input" || type === "number_input"
            ? "number"
            : type === "password_input"
            ? "password"
            : "text";

        formPayload[fieldName] = `\${form.${fieldName}}`;
        formChildren.push({
          type: "TextInput",
          name: fieldName,
          label:
            String(comp?.label || "Input")
              .trim()
              .slice(0, 20) || "Input",
          "input-type": inputType,
          ...(comp?.helperText
            ? { "helper-text": String(comp.helperText).trim().slice(0, 80) }
            : {}),
          required: Boolean(comp?.required),
        });
      }

      const footerLabel =
        String(
          scr?.footerLabel || (isLastScreen ? "Submit" : "Continue")
        )
          .trim()
          .slice(0, 35) || (isLastScreen ? "Submit" : "Continue");

      const footerAction = isLastScreen
        ? {
            name: "complete",
            payload: formPayload,
          }
        : {
            name: "navigate",
            next: {
              type: "screen",
              name: "NEXT_SCREEN_PLACEHOLDER",
            },
            payload: formPayload,
          };

      const layoutChildren: any[] = [...topChildren];

      if (formChildren.length > 0) {
        formChildren.push({
          type: "Footer",
          label: footerLabel,
          "on-click-action": footerAction,
        });
        layoutChildren.push({
          type: "Form",
          name: `form_${alphaIdx.toLowerCase()}`,
          children: formChildren,
        });
      } else {
        layoutChildren.push({
          type: "Footer",
          label: footerLabel,
          "on-click-action": footerAction,
        });
      }

      return {
        id: screenId,
        title:
          String(scr?.title || `Screen ${alphaIdx}`)
            .trim()
            .slice(0, 25) || `Screen ${alphaIdx}`,
        ...(isLastScreen ? { terminal: true } : {}),
        layout: {
          type: "SingleColumnLayout",
          children: layoutChildren,
        },
      };
    })
  );

  for (let i = 0; i < metaScreens.length - 1; i++) {
    const nextId = metaScreens[i + 1].id;
    const screenChildren = metaScreens[i].layout?.children || [];
    for (const ch of screenChildren) {
      if (ch?.type === "Form" && Array.isArray(ch.children)) {
        const footerObj = ch.children.find(
          (item: any) => item?.type === "Footer"
        );
        if (footerObj?.["on-click-action"]?.name === "navigate") {
          footerObj["on-click-action"].next = { type: "screen", name: nextId };
        }
      } else if (
        ch?.type === "Footer" &&
        ch?.["on-click-action"]?.name === "navigate"
      ) {
        ch["on-click-action"].next = { type: "screen", name: nextId };
      }
    }
  }

  return {
    version: "6.0",
    routing_model: buildRoutingModelFromScreens(metaScreens),
    screens: metaScreens,
  };
}

async function uploadMetaFlowJsonAsset(params: {
  flowId: string;
  accessToken: string;
  flowJson: Record<string, any>;
}) {
  const cleanFlowId = cleanId(params.flowId);
  const formData = new FormData();
  const jsonString = JSON.stringify(params.flowJson);
  const jsonBlob = new Blob([jsonString], {
    type: "application/json",
  });
  formData.append("file", jsonBlob, "flow.json");
  formData.append("name", "flow.json");
  formData.append("asset_type", "FLOW_JSON");

  const assetRes = await fetch(`${GRAPH_BASE}/${cleanFlowId}/assets`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
    },
    body: formData,
  });

  const assetData = await assetRes.json().catch(() => ({}));
  if (!assetRes.ok) {
    throw new Error(
      extractMetaErrorMessage(
        assetData,
        "Failed to upload Flow JSON asset to Meta"
      )
    );
  }

  const assetErrors = Array.isArray(assetData?.validation_errors)
    ? assetData.validation_errors
    : [];
  if (assetErrors.length > 0) {
    const errText = assetErrors
      .map((e: any) => e?.message || e?.error_msg || JSON.stringify(e))
      .join(" | ");
    throw new Error(`Flow JSON validation failed on Meta: ${errText}`);
  }

  return assetData;
}

export async function fetchMetaFlows(wabaId: string, accessToken: string) {
  const cleanWabaId = cleanId(wabaId);
  const url = `${GRAPH_BASE}/${cleanWabaId}/flows?fields=id,name,status,categories,endpoint_uri,json_version,validation_errors`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      extractMetaErrorMessage(data, "Failed to fetch Meta WhatsApp Flows")
    );
  }
  return data.data || [];
}

export async function fetchMetaFlowAssets(flowId: string, accessToken: string) {
  const cleanFlowId = cleanId(flowId);
  const url = `${GRAPH_BASE}/${cleanFlowId}/assets`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return null;
  return data.data?.[0]?.flow_json || null;
}

export async function createOrPublishMetaFlow(params: {
  wabaId: string;
  accessToken: string;
  name: string;
  categories?: string[];
  endpointUri?: string;
  screens?: any[];
  flowJson?: Record<string, any>;
  publish?: boolean;
  existingMetaFlowId?: string | null;
}) {
  const cleanWabaId = cleanId(params.wabaId);
  const existingId = cleanId(params.existingMetaFlowId || "");
  let targetFlowId = existingId;

  if (existingId) {
    const checkRes = await fetch(
      `${GRAPH_BASE}/${existingId}?fields=id,status,validation_errors`,
      {
        headers: { Authorization: `Bearer ${params.accessToken}` },
        cache: "no-store",
      }
    );
    const checkData = await checkRes.json().catch(() => ({}));
    const existingStatus = String(checkData?.status || "").toUpperCase();

    if (
      !checkRes.ok ||
      existingStatus === "PUBLISHED" ||
      existingStatus === "DEPRECATED"
    ) {
      targetFlowId = "";
    } else {
      const updateRes = await fetch(`${GRAPH_BASE}/${existingId}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: params.name,
          categories: params.categories || ["OTHER"],
          ...(params.endpointUri ? { endpoint_uri: params.endpointUri } : {}),
        }),
      });
      const updatedData = await updateRes.json().catch(() => ({}));
      if (!updateRes.ok) {
        const msg = extractMetaErrorMessage(updatedData, "").toLowerCase();
        if (msg.includes("published") || msg.includes("deprecated")) {
          targetFlowId = "";
        } else {
          throw new Error(
            extractMetaErrorMessage(updatedData, "Failed to update Flow on Meta")
          );
        }
      }
    }
  }

  if (!targetFlowId) {
    const createRes = await fetch(`${GRAPH_BASE}/${cleanWabaId}/flows`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: params.name,
        categories: params.categories || ["OTHER"],
        ...(params.endpointUri ? { endpoint_uri: params.endpointUri } : {}),
      }),
    });
    const created = await createRes.json().catch(() => ({}));
    if (!createRes.ok) {
      throw new Error(
        extractMetaErrorMessage(created, "Failed to create Flow on Meta")
      );
    }
    targetFlowId = String(created.id || "").trim();
  }

  if (targetFlowId) {
    const rawPayloadJson =
      params.flowJson &&
      typeof params.flowJson === "object" &&
      Array.isArray(params.flowJson.screens)
        ? params.flowJson
        : await buildMetaFlowJsonFromScreens(params.name, params.screens);

    const payloadJson = await sanitizeMetaFlowJson(rawPayloadJson);

    await uploadMetaFlowJsonAsset({
      flowId: targetFlowId,
      accessToken: params.accessToken,
      flowJson: payloadJson,
    });

    const verifyRes = await fetch(
      `${GRAPH_BASE}/${targetFlowId}?fields=id,status,validation_errors`,
      {
        headers: { Authorization: `Bearer ${params.accessToken}` },
        cache: "no-store",
      }
    );
    const verifyData = await verifyRes.json().catch(() => ({}));
    const metaValErrors = Array.isArray(verifyData?.validation_errors)
      ? verifyData.validation_errors
      : [];
    if (metaValErrors.length > 0) {
      const details = metaValErrors
        .map((e: any) => e?.message || e?.error_msg || JSON.stringify(e))
        .join(" | ");
      throw new Error(`Meta Flow JSON validation error: ${details}`);
    }
  }

  if (params.publish && targetFlowId) {
    const pubRes = await fetch(`${GRAPH_BASE}/${targetFlowId}/publish`, {
      method: "POST",
      headers: { Authorization: `Bearer ${params.accessToken}` },
    });
    const pubData = await pubRes.json().catch(() => ({}));
    if (!pubRes.ok) {
      throw new Error(
        extractMetaErrorMessage(pubData, "Flow created but failed to publish")
      );
    }
  }

  return { id: targetFlowId };
}

export async function fetchMetaQrCodes(
  phoneNumberId: string,
  accessToken: string
) {
  const cleanPhoneId = cleanId(phoneNumberId);
  const url = `${GRAPH_BASE}/${cleanPhoneId}/message_qrd_codes?fields=code,prefilled_message,deep_link_url,qr_image_url`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      extractMetaErrorMessage(data, "Failed to fetch Meta QR Codes")
    );
  }
  return Array.isArray(data?.data) ? data.data : [];
}

export async function createMetaQrCode(params: {
  phoneNumberId: string;
  accessToken: string;
  prefilledMessage: string;
  generateQrImage?: "PNG" | "SVG";
}) {
  const cleanPhoneId = cleanId(params.phoneNumberId);
  const res = await fetch(`${GRAPH_BASE}/${cleanPhoneId}/message_qrd_codes`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prefilled_message: params.prefilledMessage,
      generate_qr_image: params.generateQrImage || "PNG",
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      extractMetaErrorMessage(data, "Failed to create QR Code on Meta")
    );
  }
  return Array.isArray(data?.data) && data.data[0] ? data.data[0] : data;
}

export async function sendWhatsAppMessage(params: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  payload: Record<string, any>;
}) {
  const cleanPhoneId = cleanId(params.phoneNumberId);
  const res = await fetch(`${GRAPH_BASE}/${cleanPhoneId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: params.to,
      ...params.payload,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      extractMetaErrorMessage(data, "Failed to send WhatsApp message")
    );
  }
  return data;
}