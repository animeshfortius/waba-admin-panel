import { prisma } from "@/lib/prisma";

export interface IncomingBotPayload {
  phoneNumberId: string;
  wabaId?: string;
  channelNumber?: string;
  customerPhone: string;
  customerName?: string;
  profileName?: string;
  variables?: Record<string, any>;
  text?: string;
  interactiveId?: string;
  interactiveTitle?: string;
  flowResponseJson?: Record<string, any> | null;
  location?: { latitude?: number; longitude?: number; address?: string } | null;
  mediaUrl?: string;
  mediaType?: string;
  isTestRun?: boolean;
  forceFlowId?: string;
  forceStartNodeKey?: string;
}

export interface FlowNodeRecord {
  id: string;
  nodeKey: string;
  title: string;
  messageType: string;
  bodyText: string;
  headerText?: string | null;
  footerText?: string | null;
  mediaUrl?: string | null;
  mediaType?: string | null;
  mediaName?: string | null;
  optionsJson?: string | null;
  actionJson?: string | null;
  flowId?: string | null;
  nextNodeKey?: string | null;
  posX?: number;
  posY?: number;
  parentKey?: string | null;
  sortOrder?: number;
}

interface FlowEdgeConnection {
  id: string;
  fromKey: string;
  toKey: string;
}

interface SessionMeta {
  status: string;
  retryCount: number;
  expiresAt: string | null;
  lastNodeKey: string | null;
  vars: Record<string, any>;
}

const webhookCache = new Map<string, { expiresAt: number; data: any }>();
const MAX_CACHE_SIZE = 500;
const MAX_INPUT_RETRIES = 3;
const EXTERNAL_FETCH_TIMEOUT_MS = 15000;

function pruneExpiredCache(nowMs = Date.now()) {
  for (const [key, entry] of webhookCache.entries()) {
    if (!entry || entry.expiresAt <= nowMs) {
      webhookCache.delete(key);
    }
  }
  if (webhookCache.size > MAX_CACHE_SIZE) {
    const excess = webhookCache.size - MAX_CACHE_SIZE;
    const keys = webhookCache.keys();
    for (let i = 0; i < excess; i++) {
      const nextKey = keys.next().value;
      if (!nextKey) break;
      webhookCache.delete(nextKey);
    }
  }
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  if (typeof raw === "object") return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function extractSpreadsheetId(input?: string | null): string {
  const raw = String(input || "").trim();
  if (!raw) return "";
  const match = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match?.[1] || raw;
}

function extractCanvasConnections(
  canvasJson: string | null | undefined
): FlowEdgeConnection[] {
  const parsed = safeJsonParse<Record<string, any>>(canvasJson, {});
  const rawEdges = Array.isArray(parsed?.connections) ? parsed.connections : [];
  const edges: FlowEdgeConnection[] = [];
  const seen = new Set<string>();

  for (const edge of rawEdges) {
    const fromKey = String(edge?.fromKey || "").trim();
    const toKey = String(edge?.toKey || "").trim();
    if (!fromKey || !toKey || fromKey === toKey) continue;
    const key = `${fromKey}__${toKey}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({
      id: String(edge?.id || key),
      fromKey,
      toKey,
    });
  }
  return edges;
}

function findNodeKeySmart(
  rawKey: string | null | undefined,
  nodeMap: Map<string, FlowNodeRecord>,
  nodesList: FlowNodeRecord[]
): string | null {
  const target = String(rawKey || "").trim();
  if (!target) return null;
  if (nodeMap.has(target)) return target;

  const lower = target.toLowerCase();
  for (const n of nodesList) {
    if (
      String(n.nodeKey || "").trim().toLowerCase() === lower ||
      String(n.id || "").trim().toLowerCase() === lower
    ) {
      return n.nodeKey;
    }
  }

  const strippedTrailing = target.replace(/_\d+$/, "");
  if (strippedTrailing && nodeMap.has(strippedTrailing)) {
    return strippedTrailing;
  }

  return target;
}

function resolveArrowNextNodeKey(params: {
  fromKey: string;
  edges: FlowEdgeConnection[];
  nodeMap: Map<string, FlowNodeRecord>;
  nodesList?: FlowNodeRecord[];
  fallbackNextKey?: string | null;
}): string | null {
  const list = params.nodesList || Array.from(params.nodeMap.values());
  const outgoing = params.edges.filter((e) => e.fromKey === params.fromKey);
  if (outgoing.length > 0) {
    for (const edge of outgoing) {
      const resolved = findNodeKeySmart(edge.toKey, params.nodeMap, list);
      if (resolved && params.nodeMap.has(resolved)) {
        return resolved;
      }
    }
  }
  if (params.fallbackNextKey) {
    const resolvedFallback = findNodeKeySmart(
      params.fallbackNextKey,
      params.nodeMap,
      list
    );
    if (resolvedFallback && params.nodeMap.has(resolvedFallback)) {
      return resolvedFallback;
    }
  }
  return null;
}

function hydrateFlowNode(rawNode: any): FlowNodeRecord {
  const parsedOpts = safeJsonParse<Record<string, any>>(
    rawNode?.optionsJson,
    {}
  );
  const ext =
    parsedOpts && typeof parsedOpts === "object" && parsedOpts.__nodeExt
      ? parsedOpts.__nodeExt
      : {};

  const cleanOpts = { ...parsedOpts };
  delete cleanOpts.__nodeExt;

  const parsedActionObj = safeJsonParse<Record<string, any>>(
    rawNode?.actionJson ??
      (ext.actionJson
        ? typeof ext.actionJson === "string"
          ? ext.actionJson
          : JSON.stringify(ext.actionJson)
        : null),
    {}
  );

  const hydratedActionJson =
    rawNode?.actionJson ??
    (ext.actionJson
      ? typeof ext.actionJson === "string"
        ? ext.actionJson
        : JSON.stringify(ext.actionJson)
      : null);

  return {
    ...(rawNode as FlowNodeRecord),
    headerText:
      rawNode?.headerText ??
      ext.headerText ??
      parsedActionObj.headerText ??
      null,
    footerText:
      rawNode?.footerText ??
      ext.footerText ??
      parsedActionObj.footerText ??
      null,
    mediaUrl:
      rawNode?.mediaUrl ?? ext.mediaUrl ?? parsedActionObj.mediaUrl ?? null,
    mediaType:
      rawNode?.mediaType ?? ext.mediaType ?? parsedActionObj.mediaType ?? null,
    mediaName:
      rawNode?.mediaName ?? ext.mediaName ?? parsedActionObj.mediaName ?? null,
    optionsJson: JSON.stringify(cleanOpts),
    actionJson: hydratedActionJson,
    flowId: rawNode?.flowId ?? ext.flowId ?? parsedActionObj.flowId ?? null,
    parentKey: rawNode?.parentKey ?? ext.parentKey ?? null,
    nextNodeKey:
      rawNode?.nextNodeKey ??
      ext.nextNodeKey ??
      parsedActionObj.nextNodeKey ??
      null,
  };
}

function unpackSessionContext(contextJson: string | null | undefined): SessionMeta {
  const parsed = safeJsonParse<Record<string, any>>(contextJson, {});
  if (parsed && typeof parsed === "object" && parsed.__botSession) {
    const meta = parsed.__botSession;
    return {
      status: String(meta.status || "ACTIVE"),
      retryCount: Number(meta.retryCount || 0),
      expiresAt: meta.expiresAt ? String(meta.expiresAt) : null,
      lastNodeKey: meta.lastNodeKey ? String(meta.lastNodeKey) : null,
      vars:
        meta.vars && typeof meta.vars === "object" ? { ...meta.vars } : {},
    };
  }
  return {
    status: "ACTIVE",
    retryCount: 0,
    expiresAt: null,
    lastNodeKey: null,
    vars: parsed && typeof parsed === "object" ? { ...parsed } : {},
  };
}

function packSessionContext(meta: SessionMeta): string {
  return JSON.stringify({
    ...meta.vars,
    __botSession: {
      status: meta.status,
      retryCount: meta.retryCount,
      expiresAt: meta.expiresAt,
      lastNodeKey: meta.lastNodeKey,
      vars: meta.vars,
    },
  });
}

function getByPath(obj: any, path: string): any {
  if (!obj || !path) return undefined;
  const clean = path
    .replace(/^\{\{|\}\}$/g, "")
    .replace(/^%|%$/g, "")
    .replace(/^response\./, "");
  return clean.split(".").reduce((acc, part) => {
    if (acc === null || acc === undefined) return undefined;
    const arrMatch = part.match(/^(\w+)\[(\d+)\]$/);
    if (arrMatch) {
      return acc[arrMatch[1]]?.[Number(arrMatch[2])];
    }
    return acc[part];
  }, obj);
}

export function interpolateVariables(
  template: string | null | undefined,
  vars: Record<string, any>
): string {
  if (!template) return "";

  const aliasMap: Record<string, any> = {
    sender: vars.sender_number ?? vars.phone,
    waba_number: vars.waba_number ?? vars.display_phone ?? vars.phone_number_id,
    profile_name: vars.profilename ?? vars.profile_name ?? vars.name,
    text_message: vars.last_message ?? vars.text_message,
  };

  const withPercentTokens = template.replace(
    /%([a-zA-Z0-9_.-]+)%/g,
    (match, key) => {
      const k = String(key || "").trim();
      const lower = k.toLowerCase();
      const val =
        aliasMap[lower] ?? getByPath(vars, k) ?? getByPath(vars, lower);
      if (val === undefined || val === null) return match;
      return typeof val === "object" ? JSON.stringify(val) : String(val);
    }
  );

  return withPercentTokens.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, key) => {
    const cleanKey = String(key || "").trim();
    const lower = cleanKey.toLowerCase();
    const val =
      getByPath(vars, cleanKey) ?? getByPath(vars, lower) ?? aliasMap[lower];
    if (val === undefined || val === null) return "";
    return typeof val === "object" ? JSON.stringify(val) : String(val);
  });
}

function appendFooterToText(
  mainText: string | null | undefined,
  footerText: string | null | undefined
): string {
  const cleanMain = String(mainText || "").trim();
  const cleanFooter = String(footerText || "").trim();
  if (!cleanFooter) return cleanMain;
  if (!cleanMain) return cleanFooter;
  return `${cleanMain}\n\n${cleanFooter}`;
}

function validateInput(params: {
  value: string;
  validationType?: string | null;
  customRange?: string | null;
  hasLocation?: boolean;
  inboundMediaType?: string;
}): { valid: boolean; message: string } {
  const v = String(params.value || "").trim();
  const normType = String(params.validationType || "TEXT")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

  if (normType === "ANY" || normType === "TEXT") {
    return {
      valid: v.length > 0,
      message: v.length > 0 ? "" : "Please enter a valid text response.",
    };
  }

  if (normType === "NUMBER") {
    const num = Number(v);
    const ok = v !== "" && Number.isFinite(num);
    return { valid: ok, message: ok ? "" : "Please enter a valid number." };
  }

  if (normType === "CUSTOM_RANGE") {
    const num = Number(v);
    if (v === "" || !Number.isFinite(num)) {
      return { valid: false, message: "Please enter a valid number." };
    }
    const rangeStr = String(params.customRange || "");
    const parts = rangeStr.split(/[:,-]/).map((x) => Number(x.trim()));
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      const [minVal, maxVal] = parts;
      const ok = num >= minVal && num <= maxVal;
      return {
        valid: ok,
        message: ok
          ? ""
          : `Please enter a number between ${minVal} and ${maxVal}.`,
      };
    }
    return { valid: true, message: "" };
  }

  if (normType === "EMAIL") {
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    return {
      valid: ok,
      message: ok ? "" : "Please enter a valid email address.",
    };
  }

  if (normType === "PHONE" || normType === "PHONE_NUMBER") {
    const digits = v.replace(/\D/g, "");
    const ok = digits.length >= 10 && digits.length <= 15;
    return {
      valid: ok,
      message: ok ? "" : "Please enter a valid mobile number.",
    };
  }

  if (normType === "URL") {
    try {
      const parsed = new URL(v);
      const ok = parsed.protocol === "http:" || parsed.protocol === "https:";
      return { valid: ok, message: ok ? "" : "Please enter a valid URL." };
    } catch {
      return { valid: false, message: "Please enter a valid URL." };
    }
  }

  if (normType === "LOCATION") {
    const ok = Boolean(params.hasLocation) || v.length > 0;
    return {
      valid: ok,
      message: ok ? "" : "Please share your location.",
    };
  }

  if (
    normType === "IMAGE" ||
    normType === "VIDEO" ||
    normType === "AUDIO" ||
    normType === "FILE" ||
    normType === "DOCUMENT"
  ) {
    const mType = String(params.inboundMediaType || "").toLowerCase();
    const expected = normType === "FILE" ? "document" : normType.toLowerCase();
    const ok = mType === expected || v.length > 0;
    return {
      valid: ok,
      message: ok ? "" : `Please send a valid ${expected}.`,
    };
  }

  if (normType === "DATE") {
    const ok = !Number.isNaN(Date.parse(v));
    return { valid: ok, message: ok ? "" : "Please enter a valid date." };
  }

  return {
    valid: v.length > 0,
    message: v.length > 0 ? "" : "Response cannot be empty.",
  };
}

function parseDelaySeconds(action: Record<string, any>): number {
  const rawValue = Number(
    action.delayValue ?? action.duration ?? action.seconds ?? 1
  );
  const safeVal = Number.isFinite(rawValue) && rawValue > 0 ? rawValue : 1;
  const unit = String(action.delayUnit || action.unit || "SECONDS").toUpperCase();

  if (unit.startsWith("HOUR")) return Math.round(safeVal * 3600);
  if (unit.startsWith("MIN")) return Math.round(safeVal * 60);
  return Math.round(safeVal);
}

function parseCacheDurationMs(rawDuration: any): number {
  const s = String(rawDuration || "").trim().toLowerCase();
  if (!s) return 0;
  const hrMatch = s.match(/(\d+)\s*hour/);
  if (hrMatch) return Number(hrMatch[1]) * 3600 * 1000;
  const minMatch = s.match(/(\d+)\s*min/);
  if (minMatch) return Number(minMatch[1]) * 60 * 1000;
  return 0;
}

function matchesTrigger(
  flow: any,
  text: string,
  isFirstMessage: boolean,
  priorityTier?: "EXACT_KEYWORD" | "OTHER_MATCH" | "WILDCARD_STAR"
): boolean {
  if (!flow?.isActive) return false;
  const tType = String(flow.triggerType || "KEYWORD").toUpperCase();
  const cleanText = (text || "").trim();
  const lower = cleanText.toLowerCase();

  const keywords = String(flow.keywords || "")
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);

  const hasWildcardStar = keywords.includes("*");

  if (priorityTier === "WILDCARD_STAR") {
    return hasWildcardStar && cleanText.length > 0;
  }

  if (hasWildcardStar) {
    return false;
  }

  if (priorityTier === "EXACT_KEYWORD") {
    if (tType !== "KEYWORD" || keywords.length === 0) return false;
    return keywords.includes(lower);
  }

  if (priorityTier === "OTHER_MATCH") {
    if (tType === "KEYWORD") return false;
    if (tType === "ANY_MESSAGE") return true;
    if (tType === "FIRST_MESSAGE") return isFirstMessage;
    if (keywords.length === 0) return false;

    if (tType === "CONTAINS") {
      return keywords.some((k) => lower.includes(k));
    }
    if (tType === "REGEX") {
      return keywords.some((pattern) => {
        try {
          return new RegExp(pattern, "i").test(cleanText);
        } catch {
          return false;
        }
      });
    }
    return false;
  }

  if (tType === "ANY_MESSAGE") return true;
  if (tType === "FIRST_MESSAGE") return isFirstMessage;
  if (hasWildcardStar && cleanText.length > 0) return true;
  if (keywords.length === 0) return false;

  if (tType === "KEYWORD") return keywords.includes(lower);
  if (tType === "CONTAINS") return keywords.some((k) => lower.includes(k));
  if (tType === "REGEX") {
    return keywords.some((pattern) => {
      try {
        return new RegExp(pattern, "i").test(cleanText);
      } catch {
        return false;
      }
    });
  }
  return false;
}

function pickBestMatchingFlow(
  flows: any[],
  text: string,
  isFirstMessage: boolean,
  allowWildcard = true
) {
  const activeOnly = (flows || []).filter((f) => Boolean(f?.isActive));
  return (
    activeOnly.find((f) =>
      matchesTrigger(f, text, isFirstMessage, "EXACT_KEYWORD")
    ) ||
    activeOnly.find((f) =>
      matchesTrigger(f, text, isFirstMessage, "OTHER_MATCH")
    ) ||
    (allowWildcard
      ? activeOnly.find((f) =>
          matchesTrigger(f, text, isFirstMessage, "WILDCARD_STAR")
        ) || null
      : null)
  );
}

function classifyMediaKind(
  rawMediaType?: string | null,
  url?: string
): "image" | "video" | "document" | "text" {
  const m = String(rawMediaType || "").trim().toLowerCase();
  const u = String(url || "").trim().toLowerCase();

  if (
    m.includes("image") ||
    m.includes("jpg") ||
    m.includes("jpeg") ||
    m.includes("png") ||
    m.includes("webp")
  ) {
    return "image";
  }
  if (m.includes("video") || m.includes("mp4") || m.includes("3gp")) {
    return "video";
  }
  if (
    m.includes("doc") ||
    m.includes("pdf") ||
    m.includes("file") ||
    m.includes("application")
  ) {
    return "document";
  }

  if (/\.(jpg|jpeg|png|webp)(\?|$)/i.test(u)) return "image";
  if (/\.(mp4|3gp|mov)(\?|$)/i.test(u)) return "video";
  if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt)(\?|$)/i.test(u))
    return "document";

  return "text";
}

function buildMediaObject(
  kind: "image" | "video" | "document",
  params: {
    mediaId?: string;
    link?: string;
    caption?: string;
    filename?: string;
  }
): Record<string, any> {
  const obj: Record<string, any> = {};
  if (params.mediaId) {
    obj.id = params.mediaId;
  } else if (params.link) {
    obj.link = params.link;
  }
  if (params.caption) {
    obj.caption = params.caption;
  }
  if (kind === "document") {
    obj.filename = params.filename || "document.pdf";
  }
  return obj;
}

function sanitizeMetaListSections(
  rawSections: any[],
  vars: Record<string, any>
): Array<{
  title?: string;
  rows: Array<{ id: string; title: string; description?: string }>;
}> {
  const cleanedSections: Array<{
    title?: string;
    rows: Array<{ id: string; title: string; description?: string }>;
  }> = [];

  let totalRows = 0;
  for (let sIdx = 0; sIdx < rawSections.length; sIdx++) {
    if (cleanedSections.length >= 10 || totalRows >= 10) break;
    const sec = rawSections[sIdx] || {};
    const rawRows = Array.isArray(sec.rows) ? sec.rows : [];
    const validRows: Array<{ id: string; title: string; description?: string }> = [];

    for (let rIdx = 0; rIdx < rawRows.length; rIdx++) {
      if (totalRows >= 10) break;
      const r = rawRows[rIdx] || {};
      const rowTitle = interpolateVariables(
        String(r.title || `Option ${totalRows + 1}`),
        vars
      )
        .trim()
        .slice(0, 24);
      if (!rowTitle) continue;

      const rowId = String(r.id || `opt_${sIdx + 1}_${rIdx + 1}`)
        .trim()
        .slice(0, 200);
      const rowDesc = interpolateVariables(String(r.description || ""), vars)
        .trim()
        .slice(0, 72);

      validRows.push({
        id: rowId,
        title: rowTitle,
        ...(rowDesc ? { description: rowDesc } : {}),
      });
      totalRows += 1;
    }

    if (validRows.length > 0) {
      const secTitle = interpolateVariables(String(sec.title || ""), vars)
        .trim()
        .slice(0, 24);
      cleanedSections.push({
        ...(secTitle ? { title: secTitle } : {}),
        rows: validRows,
      });
    }
  }

  return cleanedSections;
}

async function sendMetaWhatsappPayload(
  waba: { phoneNumberId: string; accessToken: string } | null,
  to: string,
  payload: Record<string, any>,
  isTestRun?: boolean
): Promise<{ ok: boolean; response: any }> {
  const token = String(
    waba?.accessToken ||
      process.env.WHATSAPP_ACCESS_TOKEN ||
      process.env.META_ACCESS_TOKEN ||
      ""
  ).trim();
  const targetPhoneNumberId = String(waba?.phoneNumberId || "").trim();
  const graphVersion = String(process.env.META_GRAPH_VERSION || "v21.0").trim();

  if (!targetPhoneNumberId || !token) {
    console.warn("META SEND SKIPPED -> Missing phoneNumberId or accessToken", {
      targetPhoneNumberId,
      hasToken: Boolean(token),
      isTestRun: Boolean(isTestRun),
    });
    return {
      ok: Boolean(isTestRun),
      response: {
        simulated: Boolean(isTestRun),
        note: "No WABA token configured; payload built for test/preview.",
        payload,
      },
    };
  }

  try {
    const url = `https://graph.facebook.com/${graphVersion}/${targetPhoneNumberId}/messages`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        ...payload,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error("META SEND FAILED ->", {
        status: res.status,
        to,
        type: payload?.type,
        error: data?.error || data,
      });
    } else {
      console.log("META SEND SUCCESS ->", {
        to,
        type: payload?.type,
        wamid: data?.messages?.[0]?.id || null,
      });
    }
    return { ok: res.ok, response: data };
  } catch (err: any) {
    console.error("META SEND EXCEPTION ->", err?.message || err);
    return { ok: false, response: { error: err?.message || "Meta API error" } };
  }
}

async function logBotStep(params: {
  chatbotId: string;
  customerPhone: string;
  nodeKey?: string | null;
  nodeType?: string | null;
  direction?: string;
  status?: string;
  summary: string;
  payload?: any;
  isTestRun?: boolean;
}) {
  const dbAny = prisma as any;
  if (!dbAny.chatbotExecutionLog?.create) return;
  try {
    await dbAny.chatbotExecutionLog.create({
      data: {
        chatbotId: params.chatbotId,
        customerPhone: params.customerPhone,
        nodeKey: params.nodeKey || null,
        nodeType: params.nodeType || null,
        direction: params.direction || "SYSTEM",
        status: params.status || "SUCCESS",
        summary: params.summary,
        payloadJson: params.payload
          ? JSON.stringify(params.payload).slice(0, 8000)
          : null,
        isTestRun: Boolean(params.isTestRun),
      },
    });
  } catch {
    // ignore if table not present
  }
}

export async function executeChatbotIncoming(input: IncomingBotPayload) {
  pruneExpiredCache();

  const {
    phoneNumberId,
    wabaId,
    channelNumber,
    customerPhone,
    customerName,
    profileName,
    variables,
    text = "",
    interactiveId = "",
    interactiveTitle = "",
    flowResponseJson = null,
    location = null,
    mediaUrl = "",
    mediaType = "",
    isTestRun = false,
    forceFlowId,
    forceStartNodeKey,
  } = input;

  if (!customerPhone) {
    return { handled: false, reason: "MISSING_CUSTOMER_PHONE" };
  }

  const cleanChannelDigits = String(channelNumber || "")
    .replace(/\D/g, "")
    .slice(-10);

  const waba =
    (phoneNumberId
      ? await prisma.wabaAccount.findFirst({
          where: { phoneNumberId },
        })
      : null) ||
    (wabaId
      ? await prisma.wabaAccount.findFirst({
          where: { wabaId },
        })
      : null) ||
    (cleanChannelDigits.length >= 10
      ? await prisma.wabaAccount.findFirst({
          where: { displayPhone: { contains: cleanChannelDigits } },
        })
      : null) ||
    (await prisma.wabaAccount.findFirst({
      orderBy: { createdAt: "desc" },
    }));

  const resolvedPhoneNumberId = String(waba?.phoneNumberId || phoneNumberId || "").trim();
  if (!resolvedPhoneNumberId) {
    return { handled: false, reason: "MISSING_PHONE_NUMBER_ID" };
  }

  const userId = waba?.userId || "admin";

  const existingSession = await prisma.automationSessionState.findUnique({
    where: {
      phoneNumberId_customerPhone: {
        phoneNumberId: resolvedPhoneNumberId,
        customerPhone,
      },
    },
  });

  const prevMeta = unpackSessionContext(existingSession?.contextJson);

  if (!isTestRun && prevMeta.status === "PAUSED_HANDOVER") {
    return { handled: false, reason: "PAUSED_FOR_LIVE_AGENT" };
  }

  const now = new Date();
  const isSessionExpired = Boolean(
    prevMeta.expiresAt && new Date(prevMeta.expiresAt) <= now
  );
  const isFirstMessage =
    !existingSession ||
    prevMeta.status === "COMPLETED" ||
    isSessionExpired;

  const incomingProfile = String(
    profileName || customerName || variables?.profilename || ""
  ).trim();
  const resolvedProfileName =
    incomingProfile ||
    prevMeta.vars.profilename ||
    prevMeta.vars.name ||
    (isTestRun ? "Test User" : "there");

  const wabaDisplayPhone =
    (waba as any)?.displayPhone || channelNumber || resolvedPhoneNumberId || "";

  let activeFlow: any = null;
  let vars: Record<string, any> = {
    ...prevMeta.vars,
    ...(variables && typeof variables === "object" ? variables : {}),
    sender: customerPhone,
    sender_number: customerPhone,
    phone: customerPhone,
    customer_phone: customerPhone,
    wabaid: (waba as any)?.wabaId || wabaId || prevMeta.vars.wabaid || "",
    waba_number: wabaDisplayPhone,
    display_phone: wabaDisplayPhone,
    phone_number_id: resolvedPhoneNumberId,
    profilename: resolvedProfileName,
    profile_name: resolvedProfileName,
    name: resolvedProfileName,
    customer_name: resolvedProfileName,
    received_at: now.toISOString(),
    current_date: now.toISOString().slice(0, 10),
    current_time: now.toTimeString().slice(0, 8),
    current_today: now.toLocaleDateString("en-US", { weekday: "long" }),
    current_day: now.toLocaleDateString("en-US", { weekday: "long" }),
    last_message: text || interactiveTitle || "",
    text_message: text || interactiveTitle || "",
  };

  if (location) {
    vars.latitude = location.latitude ?? "";
    vars.longitude = location.longitude ?? "";
    vars.address = location.address ?? "";
  }
  if (flowResponseJson && typeof flowResponseJson === "object") {
    vars = { ...vars, ...flowResponseJson, flow_response: flowResponseJson };
  }

  let startNodeKey: string | null = null;
  let isResumingWaitingNode = false;
  let nextRetryCount = 0;
  const outboundResults: Array<{
    nodeKey: string;
    type: string;
    ok: boolean;
    response: any;
  }> = [];

  const loadActiveFlows = async () => {
    const candidateFlows = await prisma.chatbotConfig.findMany({
      where: {
        mode: "CHAT_FLOW",
        isActive: true,
      },
      include: { nodes: { orderBy: { sortOrder: "asc" } } },
      orderBy: { updatedAt: "desc" },
    });

    const scopedFlows = candidateFlows.filter((f) => {
      const ownerMatches = !userId || f.userId === userId || f.userId === "admin";
      const channelMatches =
        !f.phoneNumberId ||
        f.phoneNumberId === resolvedPhoneNumberId ||
        f.phoneNumberId === phoneNumberId;
      return ownerMatches && channelMatches && Boolean(f.isActive);
    });

    return { candidateFlows, scopedFlows };
  };

  const getInitialStartNodeKey = (flowObj: any): string | null => {
    const hydrated = (flowObj?.nodes || []).map(hydrateFlowNode);
    const map = new Map<string, FlowNodeRecord>();
    for (const n of hydrated) map.set(n.nodeKey, n);
    const edges = extractCanvasConnections(flowObj?.canvasJson);
    return (
      resolveArrowNextNodeKey({
        fromKey: "trigger",
        edges,
        nodeMap: map,
        nodesList: hydrated,
        fallbackNextKey: hydrated[0]?.nodeKey || null,
      }) ||
      hydrated[0]?.nodeKey ||
      null
    );
  };

  if (forceFlowId) {
    activeFlow = await prisma.chatbotConfig.findUnique({
      where: { id: forceFlowId },
      include: { nodes: { orderBy: { sortOrder: "asc" } } },
    });
    if (!activeFlow) {
      return { handled: false, error: "Flow not found" };
    }
    const hydratedNodes = (activeFlow.nodes || []).map(hydrateFlowNode);
    startNodeKey =
      forceStartNodeKey ||
      getInitialStartNodeKey(activeFlow) ||
      hydratedNodes[0]?.nodeKey ||
      null;
  } else if (
    existingSession &&
    existingSession.chatbotId &&
    prevMeta.status === "WAITING_INPUT" &&
    !isSessionExpired
  ) {
    const { candidateFlows, scopedFlows } = await loadActiveFlows();
    const overrideFlow =
      !interactiveId && text.trim()
        ? pickBestMatchingFlow(scopedFlows, text, isFirstMessage, false) ||
          pickBestMatchingFlow(candidateFlows, text, isFirstMessage, false)
        : null;

    if (overrideFlow && overrideFlow.id !== existingSession.chatbotId) {
      activeFlow = overrideFlow;
      startNodeKey = getInitialStartNodeKey(activeFlow);
      isResumingWaitingNode = false;
    } else {
      activeFlow = await prisma.chatbotConfig.findUnique({
        where: { id: existingSession.chatbotId },
        include: { nodes: { orderBy: { sortOrder: "asc" } } },
      });

      if (activeFlow && activeFlow.isActive && existingSession.currentNodeKey) {
        const hydratedNodes = (activeFlow.nodes || []).map(hydrateFlowNode);
        const map = new Map<string, FlowNodeRecord>();
        for (const n of hydratedNodes) map.set(n.nodeKey, n);
        const edges = extractCanvasConnections(activeFlow.canvasJson);

        const currentNode = hydratedNodes.find(
          (n: FlowNodeRecord) => n.nodeKey === existingSession.currentNodeKey
        );
        if (currentNode) {
          const actionCfg = safeJsonParse<Record<string, any>>(
            currentNode.actionJson,
            {}
          );
          const optsCfg = safeJsonParse<Record<string, any>>(
            currentNode.optionsJson,
            {}
          );

          const candidateInputText =
            text ||
            interactiveTitle ||
            interactiveId ||
            (location
              ? `${location.latitude ?? ""},${location.longitude ?? ""}`
              : "") ||
            mediaUrl ||
            (flowResponseJson ? JSON.stringify(flowResponseJson) : "");

          const requiresValidation =
            currentNode.messageType === "ASK_QUESTION" ||
            currentNode.messageType === "LOCATION_REQUEST" ||
            currentNode.messageType === "QUESTION_BUTTON" ||
            currentNode.messageType === "MULTI_LIST" ||
            currentNode.messageType === "DYNAMIC_LIST" ||
            currentNode.messageType === "CATALOG_MESSAGE" ||
            Boolean(actionCfg.validationType);

          if (requiresValidation) {
            const vCheck = validateInput({
              value: candidateInputText,
              validationType:
                actionCfg.validationType ||
                (currentNode.messageType === "LOCATION_REQUEST"
                  ? "LOCATION"
                  : "TEXT"),
              customRange: actionCfg.customRange || actionCfg.range,
              hasLocation: Boolean(location),
              inboundMediaType: mediaType,
            });

            if (!vCheck.valid) {
              nextRetryCount = prevMeta.retryCount + 1;
              const maxRetries = Number(actionCfg.maxRetries || MAX_INPUT_RETRIES);

              if (nextRetryCount >= maxRetries) {
                const limitMsg =
                  actionCfg.maxRetryMessage ||
                  "Too many invalid responses. Please start over.";
                const sendRes = await sendMetaWhatsappPayload(
                  waba,
                  customerPhone,
                  { type: "text", text: { body: limitMsg } },
                  isTestRun
                );
                outboundResults.push({
                  nodeKey: currentNode.nodeKey,
                  type: "MAX_RETRIES_EXCEEDED",
                  ...sendRes,
                });
                await prisma.automationSessionState.update({
                  where: { id: existingSession.id },
                  data: {
                    currentNodeKey: null,
                    contextJson: packSessionContext({
                      status: "COMPLETED",
                      retryCount: 0,
                      expiresAt: null,
                      lastNodeKey: currentNode.nodeKey,
                      vars,
                    }),
                    updatedAt: new Date(),
                  },
                });
                return {
                  handled: true,
                  flowId: activeFlow.id,
                  status: "MAX_RETRIES_EXCEEDED",
                  lastNodeKey: currentNode.nodeKey,
                  outboundResults,
                  variables: vars,
                };
              }

              const retryMsg =
                actionCfg.retryMessage ||
                actionCfg.errorMessage ||
                `${vCheck.message} Please try again.`;
              const sendRes = await sendMetaWhatsappPayload(
                waba,
                customerPhone,
                {
                  type: "text",
                  text: { body: retryMsg },
                },
                isTestRun
              );
              outboundResults.push({
                nodeKey: currentNode.nodeKey,
                type: "RETRY_INPUT",
                ...sendRes,
              });
              await prisma.automationSessionState.update({
                where: { id: existingSession.id },
                data: {
                  contextJson: packSessionContext({
                    ...prevMeta,
                    retryCount: nextRetryCount,
                    vars,
                  }),
                  updatedAt: new Date(),
                },
              });
              await logBotStep({
                chatbotId: activeFlow.id,
                customerPhone,
                nodeKey: currentNode.nodeKey,
                nodeType: currentNode.messageType,
                direction: "INBOUND",
                status: "WAITING",
                summary: `Validation failed (${nextRetryCount}/${maxRetries}): ${vCheck.message}`,
                isTestRun,
              });
              return {
                handled: true,
                flowId: activeFlow.id,
                status: "RETRY_INPUT",
                lastNodeKey: currentNode.nodeKey,
                outboundResults,
                variables: vars,
              };
            }
          }

          const saveVarName =
            actionCfg.saveAsVariable ||
            actionCfg.saveVariable ||
            (currentNode.messageType === "LOCATION_REQUEST"
              ? "customer_location"
              : currentNode.messageType === "CAROUSEL_MESSAGE" ||
                currentNode.messageType === "SEND_CAROUSEL"
              ? "selected_card"
              : currentNode.messageType === "SEND_FLOW_MESSAGE"
              ? "flow_response"
              : "user_answer");

          if (saveVarName) {
            vars[saveVarName] =
              currentNode.messageType === "LOCATION_REQUEST" && location
                ? location.address ||
                  `${location.latitude ?? ""},${location.longitude ?? ""}`
                : currentNode.messageType === "SEND_FLOW_MESSAGE" &&
                  flowResponseJson
                ? flowResponseJson
                : text || interactiveTitle || interactiveId || mediaUrl;
          }

          if (currentNode.messageType === "LOCATION_REQUEST" && location) {
            vars[actionCfg.latVariable || "latitude"] = location.latitude ?? "";
            vars[actionCfg.lngVariable || "longitude"] =
              location.longitude ?? "";
            vars[actionCfg.addressVariable || "address"] = location.address ?? "";
          }

          const selectedKey = String(interactiveId || text || "").trim();
          const selectedTitle = String(interactiveTitle || text || "").trim();
          vars.last_selected_id = selectedKey;
          vars.last_selected_title = selectedTitle;

          const buttons: any[] = Array.isArray(optsCfg.buttons)
            ? optsCfg.buttons
            : [];
          const matchedBtn = buttons.find(
            (b) =>
              (selectedKey &&
                String(b.id || "").trim().toLowerCase() ===
                  selectedKey.toLowerCase()) ||
              (selectedTitle &&
                String(b.title || "").trim().toLowerCase() ===
                  selectedTitle.toLowerCase())
          );

          const sections: any[] = Array.isArray(optsCfg.sections)
            ? optsCfg.sections
            : [];
          let matchedRow: any = null;
          let matchedRowFlatIndex = -1;
          let runningIndex = 0;

          for (const sec of sections) {
            const rows = Array.isArray(sec.rows) ? sec.rows : [];
            for (const r of rows) {
              const isMatch =
                (selectedKey &&
                  String(r.id || "").trim().toLowerCase() ===
                    selectedKey.toLowerCase()) ||
                (selectedTitle &&
                  String(r.title || "").trim().toLowerCase() ===
                    selectedTitle.toLowerCase());
              if (isMatch) {
                matchedRow = r;
                matchedRowFlatIndex = runningIndex;
                break;
              }
              runningIndex += 1;
            }
            if (matchedRow) break;
          }

          const cards: any[] = Array.isArray(optsCfg.cards)
            ? optsCfg.cards
            : Array.isArray(actionCfg.cards)
            ? actionCfg.cards
            : [];
          const matchedCardBtn = cards.reduce((acc: any, card: any, cIdx: number) => {
            if (acc) return acc;
            const cBtns = Array.isArray(card.buttons)
              ? card.buttons
              : card.buttonTitle
              ? [
                  {
                    id: card.buttonId || `card_${cIdx + 1}_btn`,
                    title: card.buttonTitle,
                    nextNodeKey: card.nextNodeKey,
                  },
                ]
              : [];
            const foundBtn = cBtns.find((cb: any, bIdx: number) => {
              const btnId = String(
                cb.id || `card_${cIdx + 1}_btn_${bIdx + 1}`
              ).trim();
              const btnTitle = String(cb.title || "").trim();
              return (
                (selectedKey && btnId.toLowerCase() === selectedKey.toLowerCase()) ||
                (selectedTitle &&
                  btnTitle &&
                  btnTitle.toLowerCase() === selectedTitle.toLowerCase())
              );
            });
            return foundBtn
              ? {
                  ...foundBtn,
                  cardIndex: cIdx,
                  cardNext: card.nextNodeKey || foundBtn.nextNodeKey,
                }
              : null;
          }, null);

          const isInteractiveSelectionNode =
            currentNode.messageType === "QUESTION_BUTTON" ||
            currentNode.messageType === "MULTI_LIST";

          const hasMatchedOption = Boolean(
            matchedBtn || matchedRow || matchedCardBtn
          );

          if (isInteractiveSelectionNode && !hasMatchedOption && !interactiveId) {
            startNodeKey = getInitialStartNodeKey(activeFlow);
            isResumingWaitingNode = false;
          } else {
            const rawTargetKey =
              matchedBtn?.nextNodeKey ||
              matchedRow?.nextNodeKey ||
              matchedCardBtn?.nextNodeKey ||
              matchedCardBtn?.cardNext ||
              null;

            let resolvedTargetKey = findNodeKeySmart(
              rawTargetKey,
              map,
              hydratedNodes
            );

            if (
              matchedRow &&
              (!resolvedTargetKey || !map.has(resolvedTargetKey))
            ) {
              const outgoingFromCurrent = edges.filter(
                (e) => e.fromKey === currentNode.nodeKey
              );
              if (
                matchedRowFlatIndex >= 0 &&
                outgoingFromCurrent[matchedRowFlatIndex]
              ) {
                resolvedTargetKey = findNodeKeySmart(
                  outgoingFromCurrent[matchedRowFlatIndex].toKey,
                  map,
                  hydratedNodes
                );
              }
            }

            startNodeKey =
              (resolvedTargetKey && map.has(resolvedTargetKey)
                ? resolvedTargetKey
                : null) ||
              resolveArrowNextNodeKey({
                fromKey: currentNode.nodeKey,
                edges,
                nodeMap: map,
                nodesList: hydratedNodes,
                fallbackNextKey: currentNode.nextNodeKey,
              });
            isResumingWaitingNode = true;
          }
        }
      } else {
        activeFlow = null;
      }
    }
  }

  if (!activeFlow) {
    const { candidateFlows, scopedFlows } = await loadActiveFlows();

    activeFlow =
      pickBestMatchingFlow(scopedFlows, text, isFirstMessage, true) ||
      pickBestMatchingFlow(candidateFlows, text, isFirstMessage, true);

    if (!activeFlow) {
      return {
        handled: false,
        reason: "NO_TRIGGER_MATCHED",
        checkedFlowsCount: candidateFlows.length,
        scopedFlowsCount: scopedFlows.length,
        incomingText: text,
      };
    }

    startNodeKey = getInitialStartNodeKey(activeFlow);
  }

  if (!activeFlow?.isActive) {
    return { handled: false, reason: "FLOW_INACTIVE" };
  }

  const hydratedNodes: FlowNodeRecord[] = (activeFlow.nodes || []).map(
    hydrateFlowNode
  );
  const nodeMap = new Map<string, FlowNodeRecord>();
  for (const n of hydratedNodes) {
    nodeMap.set(n.nodeKey, n);
  }
  const flowEdges = extractCanvasConnections(activeFlow.canvasJson);

  let currentKey: string | null = findNodeKeySmart(
    startNodeKey,
    nodeMap,
    hydratedNodes
  );
  let stepsExecuted = 0;
  const maxSteps = 40;
  let finalStatus = "COMPLETED";
  let lastExecutedNodeKey: string | null = currentKey;
  const visitedKeys = new Set<string>();
  const trace: string[] = [];

  if (!isResumingWaitingNode && currentKey) {
    await logBotStep({
      chatbotId: activeFlow.id,
      customerPhone,
      nodeKey: currentKey,
      nodeType: "TRIGGER",
      direction: "INBOUND",
      status: "SUCCESS",
      summary: `Flow "${activeFlow.name}" triggered by: "${
        text || interactiveTitle || "Event"
      }"`,
      isTestRun,
    });
  }

  const publicBaseUrl =
    process.env.NEXT_PUBLIC_APP_URL || "https://fortiuswaba.chickenkiller.com";

  while (currentKey && stepsExecuted < maxSteps) {
    if (visitedKeys.has(currentKey)) {
      trace.push(`${currentKey} (loop stopped)`);
      break;
    }
    visitedKeys.add(currentKey);

    stepsExecuted += 1;
    const resolvedCurrentKey = findNodeKeySmart(
      currentKey,
      nodeMap,
      hydratedNodes
    );
    const node = resolvedCurrentKey ? nodeMap.get(resolvedCurrentKey) : undefined;
    if (!node) break;

    lastExecutedNodeKey = node.nodeKey;
    trace.push(`${node.nodeKey}:${node.messageType}`);

    const arrowNextKey = resolveArrowNextNodeKey({
      fromKey: node.nodeKey,
      edges: flowEdges,
      nodeMap,
      nodesList: hydratedNodes,
      fallbackNextKey: node.nextNodeKey,
    });

    const opts = safeJsonParse<Record<string, any>>(node.optionsJson, {});
    const action = safeJsonParse<Record<string, any>>(node.actionJson, {});
    const body = interpolateVariables(node.bodyText, vars);
    const header = interpolateVariables(node.headerText, vars);
    const footer = interpolateVariables(
      node.footerText || action.footerText || "",
      vars
    );
    const bodyWithFooter = appendFooterToText(body, footer);
    const mediaUrlResolved = interpolateVariables(node.mediaUrl, vars).trim();
    const normalizedMediaUrl = mediaUrlResolved.startsWith("/")
      ? `${publicBaseUrl.replace(/\/$/, "")}${mediaUrlResolved}`
      : mediaUrlResolved;
    const mediaIdResolved = String(
      action.mediaId || opts.mediaId || ""
    ).trim();
    const type = String(node.messageType || "SEND_MESSAGE")
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "_");

    if (type === "SEND_MESSAGE") {
      const kind = classifyMediaKind(node.mediaType, normalizedMediaUrl);
      const isPublicHttpUrl = /^https?:\/\//i.test(normalizedMediaUrl);

      if (
        (mediaIdResolved || isPublicHttpUrl) &&
        (kind === "image" || kind === "video" || kind === "document")
      ) {
        const mediaObj = buildMediaObject(kind, {
          mediaId: mediaIdResolved || undefined,
          link: mediaIdResolved ? undefined : normalizedMediaUrl,
          caption: bodyWithFooter || undefined,
          filename: node.mediaName || "document.pdf",
        });

        const sendRes = await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          {
            type: kind,
            [kind]: mediaObj,
          },
          isTestRun
        );
        outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      } else {
        const sendRes = await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          {
            type: "text",
            text: { body: bodyWithFooter || "Hello!" },
          },
          isTestRun
        );
        outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      }

      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "SUCCESS",
        summary: `Sent ${kind} (${
          mediaIdResolved || normalizedMediaUrl || "text"
        }): ${bodyWithFooter.slice(0, 80)}`,
        isTestRun,
      });
      currentKey = arrowNextKey;
    } else if (type === "ASK_QUESTION") {
      const sendRes = await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        {
          type: "text",
          text: { body: bodyWithFooter || "Please share your response:" },
        },
        isTestRun
      );
      outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      finalStatus = "WAITING_INPUT";
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "WAITING",
        summary: `Asked question (${action.validationType || "TEXT"})`,
        isTestRun,
      });
      break;
    } else if (type === "LOCATION_REQUEST") {
      const locPayload: Record<string, any> = {
        type: "interactive",
        interactive: {
          type: "location_request_message",
          body: { text: body || "Please share your current location." },
          action: { name: "send_location" },
        },
      };
      if (footer) {
        locPayload.interactive.footer = { text: footer.slice(0, 60) };
      }

      const sendRes = await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        locPayload,
        isTestRun
      );
      outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      finalStatus = "WAITING_INPUT";
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "WAITING",
        summary: "Requested customer location",
        isTestRun,
      });
      break;
    } else if (type === "QUESTION_BUTTON") {
      const rawButtons: any[] = Array.isArray(opts.buttons) ? opts.buttons : [];
      const buttons = rawButtons.slice(0, 3).map((b, idx) => ({
        type: "reply",
        reply: {
          id: String(b.id || `btn_${idx + 1}`),
          title: interpolateVariables(b.title || `Option ${idx + 1}`, vars).slice(
            0,
            20
          ),
        },
      }));

      const interactiveObj: any = {
        type: "button",
        body: { text: body || "Please choose an option:" },
        action: { buttons },
      };

      const mediaKind = classifyMediaKind(
        node.mediaType || action.mediaType,
        normalizedMediaUrl
      );
      if (
        (mediaIdResolved || /^https?:\/\//i.test(normalizedMediaUrl)) &&
        (mediaKind === "image" || mediaKind === "video" || mediaKind === "document")
      ) {
        interactiveObj.header = {
          type: mediaKind,
          [mediaKind]: buildMediaObject(mediaKind, {
            mediaId: mediaIdResolved || undefined,
            link: mediaIdResolved ? undefined : normalizedMediaUrl,
            filename: node.mediaName || "document.pdf",
          }),
        };
      } else if (header) {
        interactiveObj.header = { type: "text", text: header.slice(0, 60) };
      }

      if (footer) {
        interactiveObj.footer = { text: footer.slice(0, 60) };
      }

      const sendRes = await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        { type: "interactive", interactive: interactiveObj },
        isTestRun
      );
      outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      finalStatus = "WAITING_INPUT";
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "WAITING",
        summary: `Sent ${buttons.length} reply buttons`,
        isTestRun,
      });
      break;
    } else if (type === "ACTION_BUTTON") {
      const ctaType = String(action.ctaType || "URL").toUpperCase();
      const ctaUrl = interpolateVariables(
        action.urlButtonLink || action.ctaUrl || opts.ctaUrl || action.url || "",
        vars
      ).trim();
      const ctaLabel = interpolateVariables(
        action.urlButtonText ||
          action.callButtonText ||
          action.ctaText ||
          action.buttonText ||
          opts.buttonText ||
          "Open Link",
        vars
      ).slice(0, 20);

      if (ctaType === "URL" && ctaUrl) {
        const ctaInteractive: any = {
          type: "cta_url",
          body: { text: body || "Click below to continue:" },
          action: {
            name: "cta_url",
            parameters: {
              display_text: ctaLabel,
              url: ctaUrl,
            },
          },
        };
        if (header) {
          ctaInteractive.header = { type: "text", text: header.slice(0, 60) };
        }
        if (footer) {
          ctaInteractive.footer = { text: footer.slice(0, 60) };
        }

        const sendRes = await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          { type: "interactive", interactive: ctaInteractive },
          isTestRun
        );
        outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      } else if (bodyWithFooter) {
        const sendRes = await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          { type: "text", text: { body: bodyWithFooter } },
          isTestRun
        );
        outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      }

      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "SUCCESS",
        summary: `Action button executed -> next: ${arrowNextKey || "END"}`,
        isTestRun,
      });
      currentKey = arrowNextKey;
    } else if (type === "MULTI_LIST" || type === "DYNAMIC_LIST") {
      let rawSections: any[] = [];
      if (type === "DYNAMIC_LIST") {
        const listSource = getByPath(vars, action.sourcePath || "");
        const arr = Array.isArray(listSource) ? listSource : [];
        const rows = arr.slice(0, 10).map((item: any, idx: number) => ({
          id: String(getByPath(item, action.idKey || "id") ?? idx + 1),
          title: String(
            getByPath(item, action.titleKey || "name") ?? `Item ${idx + 1}`
          ),
          description: String(
            getByPath(item, action.descKey || "description") ?? ""
          ),
        }));
        rawSections = [{ title: action.sectionTitle || "Options", rows }];
      } else {
        rawSections = Array.isArray(opts.sections) ? opts.sections : [];
      }

      const sections = sanitizeMetaListSections(rawSections, vars);

      if (sections.length === 0) {
        const fallbackBody =
          bodyWithFooter ||
          action.emptyMessage ||
          "No options available right now.";
        const sendRes = await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          { type: "text", text: { body: fallbackBody } },
          isTestRun
        );
        outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
        await logBotStep({
          chatbotId: activeFlow.id,
          customerPhone,
          nodeKey: node.nodeKey,
          nodeType: type,
          direction: "OUTBOUND",
          status: "SKIPPED",
          summary: `${type} had 0 valid options; sent fallback text`,
          isTestRun,
        });
        currentKey = arrowNextKey;
        continue;
      }

      const buttonLabel =
        interpolateVariables(
          String(
            opts.buttonText ||
              action.buttonText ||
              action.menuLabelText ||
              "Select Option"
          ),
          vars
        )
          .trim()
          .slice(0, 20) || "Select Option";

      const interactiveObj: any = {
        type: "list",
        body: { text: body || "Please select from the list:" },
        action: {
          button: buttonLabel,
          sections,
        },
      };
      if (header) {
        interactiveObj.header = { type: "text", text: header.slice(0, 60) };
      }
      if (footer) {
        interactiveObj.footer = { text: footer.slice(0, 60) };
      }

      const sendRes = await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        { type: "interactive", interactive: interactiveObj },
        isTestRun
      );
      outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      finalStatus = "WAITING_INPUT";
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: sendRes.ok ? "WAITING" : "FAILED",
        summary: sendRes.ok
          ? `Sent ${type} menu (${sections.reduce(
              (acc, s) => acc + s.rows.length,
              0
            )} options)`
          : `Failed ${type} menu: ${JSON.stringify(sendRes.response).slice(
              0,
              200
            )}`,
        payload: sendRes.response,
        isTestRun,
      });
      break;
    } else if (type === "CAROUSEL_MESSAGE" || type === "SEND_CAROUSEL") {
      const rawCards: any[] = Array.isArray(opts.cards)
        ? opts.cards
        : Array.isArray(action.cards)
        ? action.cards
        : [];
      const cardMediaType = String(
        action.headerMediaType || node.mediaType || "image"
      ).toLowerCase();

      const cards = rawCards.slice(0, 10).map((card: any, cIdx: number) => {
        const cMediaUrl = interpolateVariables(
          card.mediaUrl || card.imageUrl || card.videoUrl || "",
          vars
        ).trim();
        const normCardUrl = cMediaUrl.startsWith("/")
          ? `${publicBaseUrl.replace(/\/$/, "")}${cMediaUrl}`
          : cMediaUrl;
        const kind = classifyMediaKind(
          card.mediaType || cardMediaType,
          normCardUrl
        );
        const mediaKind = kind === "video" ? "video" : "image";
        const cardBtns = Array.isArray(card.buttons)
          ? card.buttons
          : card.buttonTitle
          ? [
              {
                id: card.buttonId || `card_${cIdx + 1}_btn`,
                title: card.buttonTitle,
                url: card.buttonUrl,
              },
            ]
          : [];

        const cButtons = cardBtns.slice(0, 2).map((b: any, bIdx: number) => {
          if (b.url || action.buttonType === "1 URL Button") {
            return {
              type: "cta_url",
              cta_url: {
                display_text: interpolateVariables(
                  b.title || "View",
                  vars
                ).slice(0, 20),
                url: interpolateVariables(b.url || "", vars),
              },
            };
          }
          return {
            type: "quick_reply",
            quick_reply: {
              id: String(b.id || `card_${cIdx + 1}_btn_${bIdx + 1}`),
              title: interpolateVariables(
                b.title || `Select ${bIdx + 1}`,
                vars
              ).slice(0, 20),
            },
          };
        });

        return {
          card_index: cIdx,
          header: {
            type: mediaKind,
            [mediaKind]: buildMediaObject(mediaKind, {
              mediaId: card.mediaId || undefined,
              link: card.mediaId ? undefined : normCardUrl,
            }),
          },
          body: {
            text: interpolateVariables(card.bodyText || card.body || "", vars),
          },
          action: { buttons: cButtons },
        };
      });

      const sendRes = await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        {
          type: "interactive",
          interactive: {
            type: "carousel",
            body: { text: body || "Check out our latest collection!" },
            action: { cards },
          },
        },
        isTestRun
      );
      outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      finalStatus = "WAITING_INPUT";
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "WAITING",
        summary: `Sent carousel with ${cards.length} cards`,
        isTestRun,
      });
      break;
    } else if (type === "CATALOG_MESSAGE") {
      const catType = String(
        action.catalogMessageType || action.mode || "FULL_CATALOG"
      )
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "_");
      const catalogId = String(
        node.flowId || action.catalogId || opts.catalogId || ""
      ).trim();

      let interactivePayload: Record<string, any>;
      if (catType === "SINGLE_PRODUCT") {
        interactivePayload = {
          type: "product",
          body: body ? { text: body } : undefined,
          footer: footer ? { text: footer.slice(0, 60) } : undefined,
          action: {
            catalog_id: catalogId,
            product_retailer_id: interpolateVariables(
              action.productRetailerId || action.productId || "",
              vars
            ),
          },
        };
      } else if (catType === "MULTI_PRODUCT_LIST") {
        interactivePayload = {
          type: "product_list",
          header: {
            type: "text",
            text: (header || "Featured Products").slice(0, 60),
          },
          body: { text: body || "Explore our selected products:" },
          footer: footer ? { text: footer.slice(0, 60) } : undefined,
          action: {
            catalog_id: catalogId,
            sections: Array.isArray(opts.sections)
              ? opts.sections
              : Array.isArray(action.sections)
              ? action.sections
              : [],
          },
        };
      } else {
        interactivePayload = {
          type: "catalog_message",
          body: { text: body || "Browse our full catalog:" },
          footer: footer ? { text: footer.slice(0, 60) } : undefined,
          action: {
            name: "catalog_message",
            parameters: {
              ...(catalogId ? { catalog_id: catalogId } : {}),
              ...(action.thumbnailProductRetailerId ||
              action.productRetailerId
                ? {
                    thumbnail_product_retailer_id: interpolateVariables(
                      action.thumbnailProductRetailerId ||
                        action.productRetailerId,
                      vars
                    ),
                  }
                : {}),
            },
          },
        };
      }

      if (!interactivePayload.body) delete interactivePayload.body;
      if (!interactivePayload.footer) delete interactivePayload.footer;

      const sendRes = await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        { type: "interactive", interactive: interactivePayload },
        isTestRun
      );
      outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "SUCCESS",
        summary: `Sent catalog message (${catType})`,
        isTestRun,
      });
      currentKey = arrowNextKey;
    } else if (type === "SEND_FLOW_MESSAGE") {
      const flowMsgObj: any = {
        type: "flow",
        body: { text: body || "Please complete this form." },
        action: {
          name: "flow",
          parameters: {
            flow_message_version: "3",
            flow_token: `${activeFlow.id}_${Date.now()}`,
            flow_id: node.flowId || action.flowId || "",
            flow_cta: (action.ctaText || action.buttonText || "Open Form").slice(
              0,
              20
            ),
            flow_action: action.flowAction || "navigate",
            flow_action_payload: {
              screen: action.screenId || "FIRST_SCREEN",
            },
          },
        },
      };
      if (header) {
        flowMsgObj.header = { type: "text", text: header.slice(0, 60) };
      }
      if (footer) {
        flowMsgObj.footer = { text: footer.slice(0, 60) };
      }

      const sendRes = await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        { type: "interactive", interactive: flowMsgObj },
        isTestRun
      );
      outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      finalStatus = "WAITING_INPUT";
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "WAITING",
        summary: `Sent WhatsApp Flow (${node.flowId || action.flowId})`,
        isTestRun,
      });
      break;
    } else if (type === "WHATSAPP_TEMPLATE") {
      const tplName = action.templateName || node.flowId || "";
      const lang = action.language || "en_US";
      const bodyParams: string[] = Array.isArray(action.bodyParams)
        ? action.bodyParams.map((p: string) => interpolateVariables(p, vars))
        : [];

      const components: any[] = [];
      if (bodyParams.length > 0) {
        components.push({
          type: "body",
          parameters: bodyParams.map((textVal) => ({
            type: "text",
            text: textVal,
          })),
        });
      }

      const sendRes = await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        {
          type: "template",
          template: {
            name: tplName,
            language: { code: lang },
            components,
          },
        },
        isTestRun
      );
      outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "SUCCESS",
        summary: `Sent template "${tplName}"`,
        isTestRun,
      });
      currentKey = arrowNextKey;
    } else if (type === "WEBHOOK_CONFIG") {
      const url = interpolateVariables(
        action.url || action.webhookUrl,
        vars
      ).trim();
      const method = String(action.method || "POST").toUpperCase();
      const headersObj = safeJsonParse<Record<string, string>>(
        interpolateVariables(action.headersJson, vars),
        { "Content-Type": "application/json" }
      );
      const reqBodyStr = interpolateVariables(
        action.bodyJson || action.customJsonBody,
        vars
      );
      const cacheMs = action.reuseResponse
        ? parseCacheDurationMs(action.cacheDuration)
        : 0;
      const cacheKey = `${resolvedPhoneNumberId}:${method}:${url}:${reqBodyStr}`;

      try {
        let apiJson: any;
        let statusCode = 200;

        const cachedEntry = cacheMs > 0 ? webhookCache.get(cacheKey) : null;
        if (cachedEntry && cachedEntry.expiresAt > Date.now()) {
          apiJson = cachedEntry.data;
        } else {
          if (cachedEntry) webhookCache.delete(cacheKey);
          const apiRes = await fetch(url, {
            method,
            headers: headersObj,
            body: method !== "GET" && reqBodyStr ? reqBodyStr : undefined,
            signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
          });
          statusCode = apiRes.status;
          apiJson = await apiRes.json().catch(() => ({}));
          if (!apiRes.ok) {
            throw new Error(`HTTP ${statusCode}`);
          }
          if (cacheMs > 0) {
            webhookCache.set(cacheKey, {
              expiresAt: Date.now() + cacheMs,
              data: apiJson,
            });
            pruneExpiredCache();
          }
        }

        const saveVar =
          action.responseVariable || action.saveVariable || "api_response";
        vars[saveVar] = apiJson;

        if (action.extractPath && action.extractAs) {
          vars[action.extractAs] = getByPath(apiJson, action.extractPath);
        }

        await logBotStep({
          chatbotId: activeFlow.id,
          customerPhone,
          nodeKey: node.nodeKey,
          nodeType: type,
          direction: "ACTION",
          status: "SUCCESS",
          summary: `${method} ${url} -> ${statusCode}`,
          payload: apiJson,
          isTestRun,
        });
        currentKey = action.successNodeKey || arrowNextKey;
      } catch (err: any) {
        await logBotStep({
          chatbotId: activeFlow.id,
          customerPhone,
          nodeKey: node.nodeKey,
          nodeType: type,
          direction: "ERROR",
          status: "FAILED",
          summary: `Webhook failed: ${err?.message || "Network error"}`,
          isTestRun,
        });
        currentKey = action.failedNodeKey || arrowNextKey;
      }
    } else if (type === "GOOGLE_SHEET_REPORT") {
      const sheetUrl = interpolateVariables(
        action.webhookUrl || action.url,
        vars
      ).trim();
      const spreadsheetId = extractSpreadsheetId(
        interpolateVariables(action.spreadsheetId, vars)
      );
      const sheetName =
        interpolateVariables(action.sheetName || "Sheet1", vars).trim() ||
        "Sheet1";
      const columns = String(action.columnsCsv || "")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

      const mergedRowData: Record<string, any> = {
        timestamp: new Date().toISOString(),
        flow_name: activeFlow.name || "",
        phone: customerPhone,
        customer_phone: customerPhone,
        name: vars.name || vars.profilename || "",
        ...vars,
      };

      const orderedValues =
        columns.length > 0
          ? columns.map((col) => {
              const val = mergedRowData[col];
              return typeof val === "object" && val !== null
                ? JSON.stringify(val)
                : String(val ?? "");
            })
          : Object.values(mergedRowData).map((v) =>
              typeof v === "object" && v !== null
                ? JSON.stringify(v)
                : String(v ?? "")
            );

      const rowPayload = {
        timestamp: new Date().toISOString(),
        flowName: activeFlow.name || "",
        spreadsheetId,
        sheetName,
        columns,
        values: orderedValues,
        row: Object.fromEntries(
          (columns.length > 0 ? columns : Object.keys(mergedRowData)).map(
            (k, idx) => [k, orderedValues[idx] ?? ""]
          )
        ),
        phone: customerPhone,
        variables: mergedRowData,
      };

      if (sheetUrl) {
        try {
          const sheetRes = await fetch(sheetUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(rowPayload),
            signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
          });
          if (!sheetRes.ok) {
            throw new Error(`HTTP ${sheetRes.status}`);
          }
          await logBotStep({
            chatbotId: activeFlow.id,
            customerPhone,
            nodeKey: node.nodeKey,
            nodeType: type,
            direction: "ACTION",
            status: "SUCCESS",
            summary: `Exported row to Google Sheet (${sheetName}) via webhook`,
            payload: rowPayload,
            isTestRun,
          });
        } catch (sheetErr: any) {
          await logBotStep({
            chatbotId: activeFlow.id,
            customerPhone,
            nodeKey: node.nodeKey,
            nodeType: type,
            direction: "ERROR",
            status: "FAILED",
            summary: `Google Sheet export failed: ${
              sheetErr?.message || "Network error"
            }`,
            isTestRun,
          });
        }
      } else {
        await logBotStep({
          chatbotId: activeFlow.id,
          customerPhone,
          nodeKey: node.nodeKey,
          nodeType: type,
          direction: "ACTION",
          status: spreadsheetId ? "SUCCESS" : "SKIPPED",
          summary: spreadsheetId
            ? `Prepared Google Sheet row for ${spreadsheetId} (${sheetName})`
            : "Google Sheet node reached (no webhookUrl/spreadsheetId configured)",
          payload: rowPayload,
          isTestRun,
        });
      }
      currentKey = arrowNextKey;
    } else if (type === "GOOGLE_CALENDAR_BOOKING") {
      const bookingMode = String(action.bookingMode || "EVENT").toUpperCase();
      const eventTitle = interpolateVariables(
        action.eventTitle || `Booking with ${resolvedProfileName}`,
        vars
      ).trim();
      const dateValue = interpolateVariables(
        action.dateValue || "{{current_date}}",
        vars
      ).trim();
      const timeValue = interpolateVariables(
        action.timeValue || "{{current_time}}",
        vars
      ).trim();
      const attendeeValue = interpolateVariables(
        action.attendeeValue || customerPhone,
        vars
      ).trim();
      const bookingWebhookUrl = interpolateVariables(
        action.webhookUrl || action.url || "",
        vars
      ).trim();

      const bookingRecord = {
        mode: bookingMode,
        title: eventTitle,
        date: dateValue,
        time: timeValue,
        attendee: attendeeValue,
        customerPhone,
        bookedAt: new Date().toISOString(),
      };
      vars.last_booking = bookingRecord;

      if (bookingWebhookUrl) {
        try {
          const bookRes = await fetch(bookingWebhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(bookingRecord),
            signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
          });
          if (!bookRes.ok) {
            throw new Error(`HTTP ${bookRes.status}`);
          }
        } catch (bookErr: any) {
          await logBotStep({
            chatbotId: activeFlow.id,
            customerPhone,
            nodeKey: node.nodeKey,
            nodeType: type,
            direction: "ERROR",
            status: "FAILED",
            summary: `Booking webhook failed: ${
              bookErr?.message || "Network error"
            }`,
            isTestRun,
          });
        }
      }

      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "ACTION",
        status: "SUCCESS",
        summary: `${
          bookingMode === "APPOINTMENT_SCHEDULE"
            ? "Appointment schedule"
            : "Calendar event"
        } recorded: "${eventTitle}" (${dateValue} ${timeValue})`,
        payload: bookingRecord,
        isTestRun,
      });
      currentKey = arrowNextKey;
    } else if (type === "AGENT_NOTIFICATION") {
      if (bodyWithFooter && !isTestRun) {
        const sendRes = await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          { type: "text", text: { body: bodyWithFooter } },
          isTestRun
        );
        outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      }
      if (!isTestRun) {
        finalStatus = "PAUSED_HANDOVER";
      }
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "ACTION",
        status: isTestRun ? "SUCCESS" : "HANDOVER",
        summary: `Handed over to live agent (${
          action.agentName || action.providerType || "Support"
        })`,
        isTestRun,
      });
      if (!isTestRun) break;
      currentKey = arrowNextKey;
    } else if (type === "DELAY") {
      const totalDelaySec = parseDelaySeconds(action);
      if (!isTestRun && totalDelaySec > 0 && totalDelaySec <= 10) {
        await new Promise((r) => setTimeout(r, totalDelaySec * 1000));
      }
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "ACTION",
        status: isTestRun || totalDelaySec <= 10 ? "SUCCESS" : "SCHEDULED",
        summary: `Delayed ${totalDelaySec}s`,
        isTestRun,
      });
      currentKey = arrowNextKey;
    } else {
      if (bodyWithFooter) {
        const sendRes = await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          { type: "text", text: { body: bodyWithFooter } },
          isTestRun
        );
        outboundResults.push({ nodeKey: node.nodeKey, type, ...sendRes });
      }
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "SUCCESS",
        summary: `Executed ${type}`,
        isTestRun,
      });
      currentKey = arrowNextKey;
    }
  }

  const flowMeta = safeJsonParse<Record<string, any>>(
    activeFlow.canvasJson,
    {}
  )?.__meta;
  const timeoutMins = Number(
    flowMeta?.defaultTimeoutMins ?? activeFlow.defaultTimeoutMins ?? 30
  );

  const expiresAtIso = new Date(
    Date.now() + timeoutMins * 60 * 1000
  ).toISOString();

  const packedContext = packSessionContext({
    status: finalStatus,
    retryCount: 0,
    expiresAt: expiresAtIso,
    lastNodeKey: lastExecutedNodeKey,
    vars,
  });

  const nextNodeKeyForSession =
    finalStatus === "WAITING_INPUT" ? lastExecutedNodeKey : null;

  await prisma.automationSessionState.upsert({
    where: {
      phoneNumberId_customerPhone: {
        phoneNumberId: resolvedPhoneNumberId,
        customerPhone,
      },
    },
    update: {
      chatbotId: activeFlow.id,
      currentNodeKey: nextNodeKeyForSession,
      contextJson: packedContext,
      updatedAt: new Date(),
    },
    create: {
      phoneNumberId: resolvedPhoneNumberId,
      customerPhone,
      chatbotId: activeFlow.id,
      currentNodeKey: nextNodeKeyForSession,
      contextJson: packedContext,
    },
  });

  return {
    handled: true,
    flowId: activeFlow.id,
    status: finalStatus,
    lastNodeKey: lastExecutedNodeKey,
    trace,
    outboundResults,
    variables: vars,
  };
}