import { prisma } from "@/lib/prisma";

export interface IncomingBotPayload {
  phoneNumberId: string;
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

interface SessionMeta {
  status: string;
  retryCount: number;
  expiresAt: string | null;
  lastNodeKey: string | null;
  vars: Record<string, any>;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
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
    headerText: rawNode?.headerText ?? ext.headerText ?? null,
    footerText:
      rawNode?.footerText ?? ext.footerText ?? parsedActionObj.footerText ?? null,
    mediaUrl: rawNode?.mediaUrl ?? ext.mediaUrl ?? null,
    mediaType: rawNode?.mediaType ?? ext.mediaType ?? null,
    mediaName: rawNode?.mediaName ?? ext.mediaName ?? null,
    optionsJson: JSON.stringify(cleanOpts),
    actionJson: hydratedActionJson,
    flowId: rawNode?.flowId ?? ext.flowId ?? null,
    parentKey: rawNode?.parentKey ?? ext.parentKey ?? null,
    nextNodeKey: rawNode?.nextNodeKey ?? ext.nextNodeKey ?? null,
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
  const clean = path.replace(/^\{\{|\}\}$/g, "").replace(/^response\./, "");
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
  return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, key) => {
    const cleanKey = key.trim();
    const val =
      getByPath(vars, cleanKey) ?? getByPath(vars, cleanKey.toLowerCase());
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

function validateInput(
  value: string,
  validationType?: string | null
): { valid: boolean; message: string } {
  const v = (value || "").trim();
  const type = String(validationType || "ANY").toUpperCase();

  if (type === "EMAIL") {
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    return { valid: ok, message: ok ? "" : "Please enter a valid email address." };
  }
  if (type === "NUMBER") {
    const ok = !Number.isNaN(Number(v)) && v !== "";
    return { valid: ok, message: ok ? "" : "Please enter a valid number." };
  }
  if (type === "PHONE") {
    const digits = v.replace(/\D/g, "");
    const ok = digits.length >= 10 && digits.length <= 15;
    return { valid: ok, message: ok ? "" : "Please enter a valid mobile number." };
  }
  if (type === "DATE") {
    const ok = !Number.isNaN(Date.parse(v));
    return { valid: ok, message: ok ? "" : "Please enter a valid date." };
  }
  return { valid: v.length > 0, message: v.length > 0 ? "" : "Input cannot be empty." };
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

async function sendMetaWhatsappPayload(
  waba: { phoneNumberId: string; accessToken: string } | null,
  to: string,
  payload: Record<string, any>,
  isTestRun?: boolean
): Promise<{ ok: boolean; response: any }> {
  const token =
    waba?.accessToken ||
    process.env.WHATSAPP_ACCESS_TOKEN ||
    process.env.META_ACCESS_TOKEN ||
    "";
  const targetPhoneNumberId = waba?.phoneNumberId || "";

  if (!targetPhoneNumberId || !token) {
    console.warn(
      "CHATBOT OUTBOUND SKIPPED (missing phoneNumberId or accessToken):",
      {
        hasPhoneNumberId: Boolean(targetPhoneNumberId),
        hasToken: Boolean(token),
        to,
      }
    );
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
    const url = `https://graph.facebook.com/v21.0/${targetPhoneNumberId}/messages`;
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
    console.log("META SEND RESULT ->", {
      to,
      type: payload?.type,
      ok: res.ok,
      status: res.status,
      data,
    });
    return { ok: res.ok, response: data };
  } catch (err: any) {
    console.error("META SEND ERROR ->", err?.message || err);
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
  const {
    phoneNumberId,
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
    isTestRun = false,
    forceFlowId,
    forceStartNodeKey,
  } = input;

  const waba =
    (await prisma.wabaAccount.findFirst({
      where: { phoneNumberId },
    })) ||
    (await prisma.wabaAccount.findFirst({
      orderBy: { createdAt: "desc" },
    }));

  const resolvedPhoneNumberId = waba?.phoneNumberId || phoneNumberId;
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
  const incomingProfile = String(
    profileName || customerName || variables?.profilename || ""
  ).trim();
  const resolvedProfileName =
    incomingProfile ||
    prevMeta.vars.profilename ||
    prevMeta.vars.name ||
    (isTestRun ? "Test User" : "there");

  let activeFlow: any = null;
  let vars: Record<string, any> = {
    ...prevMeta.vars,
    ...(variables && typeof variables === "object" ? variables : {}),
    sender_number: customerPhone,
    phone: customerPhone,
    customer_phone: customerPhone,
    wabaid: (waba as any)?.wabaId || prevMeta.vars.wabaid || "",
    profilename: resolvedProfileName,
    profile_name: resolvedProfileName,
    name: resolvedProfileName,
    customer_name: resolvedProfileName,
    received_at: now.toISOString(),
    current_date: now.toISOString().slice(0, 10),
    current_time: now.toTimeString().slice(0, 8),
    current_today: now.toLocaleDateString("en-US", { weekday: "long" }),
    last_message: text || interactiveTitle || "",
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

  const isFirstMessage = !existingSession;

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

  if (forceFlowId) {
    activeFlow = await prisma.chatbotConfig.findUnique({
      where: { id: forceFlowId },
      include: { nodes: { orderBy: { sortOrder: "asc" } } },
    });
    if (!activeFlow) {
      return { handled: false, error: "Flow not found" };
    }
    const hydratedNodes = (activeFlow.nodes || []).map(hydrateFlowNode);
    startNodeKey = forceStartNodeKey || hydratedNodes[0]?.nodeKey || null;
    vars = {
      ...(variables && typeof variables === "object" ? variables : {}),
      sender_number: customerPhone,
      phone: customerPhone,
      customer_phone: customerPhone,
      wabaid: (waba as any)?.wabaId || "",
      profilename: resolvedProfileName,
      profile_name: resolvedProfileName,
      name: resolvedProfileName,
      customer_name: resolvedProfileName,
      received_at: now.toISOString(),
      current_date: now.toISOString().slice(0, 10),
      current_time: now.toTimeString().slice(0, 8),
      current_today: now.toLocaleDateString("en-US", { weekday: "long" }),
    };
  } else if (
    existingSession &&
    existingSession.chatbotId &&
    prevMeta.status === "WAITING_INPUT" &&
    (!prevMeta.expiresAt || new Date(prevMeta.expiresAt) > new Date())
  ) {
    const { candidateFlows, scopedFlows } = await loadActiveFlows();
    const overrideFlow =
      !interactiveId && text.trim()
        ? pickBestMatchingFlow(scopedFlows, text, isFirstMessage, false) ||
          pickBestMatchingFlow(candidateFlows, text, isFirstMessage, false)
        : null;

    if (overrideFlow && overrideFlow.id !== existingSession.chatbotId) {
      activeFlow = overrideFlow;
      const hydratedNodes = (activeFlow.nodes || []).map(hydrateFlowNode);
      startNodeKey = hydratedNodes[0]?.nodeKey || null;
      isResumingWaitingNode = false;
    } else {
      activeFlow = await prisma.chatbotConfig.findUnique({
        where: { id: existingSession.chatbotId },
        include: { nodes: { orderBy: { sortOrder: "asc" } } },
      });

      if (activeFlow && activeFlow.isActive && existingSession.currentNodeKey) {
        const hydratedNodes = (activeFlow.nodes || []).map(hydrateFlowNode);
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

          if (currentNode.messageType === "ASK_QUESTION") {
            const vCheck = validateInput(
              text || interactiveTitle,
              actionCfg.validationType
            );
            if (!vCheck.valid) {
              const retryMsg =
                actionCfg.retryMessage || `${vCheck.message} Please try again.`;
              await sendMetaWhatsappPayload(waba, customerPhone, {
                type: "text",
                text: { body: retryMsg },
              });
              nextRetryCount = prevMeta.retryCount + 1;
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
                summary: `Validation failed: ${vCheck.message}`,
              });
              return { handled: true, flowId: activeFlow.id, status: "RETRY_INPUT" };
            }

            const saveVarName = actionCfg.saveAsVariable || "user_answer";
            vars[saveVarName] = text || interactiveTitle || mediaUrl;
          }

          if (currentNode.messageType === "LOCATION_REQUEST" && location) {
            vars[actionCfg.latVariable || "latitude"] = location.latitude ?? "";
            vars[actionCfg.lngVariable || "longitude"] = location.longitude ?? "";
            vars[actionCfg.addressVariable || "address"] = location.address ?? "";
          }

          const selectedKey = interactiveId || text.trim();
          vars.last_selected_id = selectedKey;
          vars.last_selected_title = interactiveTitle || text.trim();

          const buttons: any[] = Array.isArray(optsCfg.buttons)
            ? optsCfg.buttons
            : [];
          const matchedBtn = buttons.find(
            (b) =>
              String(b.id || "").toLowerCase() === selectedKey.toLowerCase() ||
              String(b.title || "").toLowerCase() === selectedKey.toLowerCase()
          );

          const sections: any[] = Array.isArray(optsCfg.sections)
            ? optsCfg.sections
            : [];
          let matchedRow: any = null;
          for (const sec of sections) {
            const rows = Array.isArray(sec.rows) ? sec.rows : [];
            const found = rows.find(
              (r: any) =>
                String(r.id || "").toLowerCase() === selectedKey.toLowerCase() ||
                String(r.title || "").toLowerCase() === selectedKey.toLowerCase()
            );
            if (found) {
              matchedRow = found;
              break;
            }
          }

          startNodeKey =
            matchedBtn?.nextNodeKey ||
            matchedRow?.nextNodeKey ||
            currentNode.nextNodeKey ||
            null;
          isResumingWaitingNode = true;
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

    const hydratedNodes = (activeFlow.nodes || []).map(hydrateFlowNode);
    startNodeKey = hydratedNodes[0]?.nodeKey || null;
  }

  if (!activeFlow?.isActive) {
    return { handled: false, reason: "FLOW_INACTIVE" };
  }

  if (!startNodeKey) {
    return { handled: false, reason: "NO_START_NODE" };
  }

  const hydratedNodes: FlowNodeRecord[] = (activeFlow.nodes || []).map(
    hydrateFlowNode
  );
  const nodeMap = new Map<string, FlowNodeRecord>();
  for (const n of hydratedNodes) {
    nodeMap.set(n.nodeKey, n);
  }

  let currentKey: string | null = startNodeKey;
  let stepsExecuted = 0;
  const maxSteps = 20;
  let finalStatus = "COMPLETED";
  let lastExecutedNodeKey: string | null = currentKey;

  if (!isResumingWaitingNode) {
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
    stepsExecuted += 1;
    const node = nodeMap.get(currentKey);
    if (!node) break;

    lastExecutedNodeKey = node.nodeKey;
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
    const type = String(node.messageType || "SEND_MESSAGE").toUpperCase();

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

        await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          {
            type: kind,
            [kind]: mediaObj,
          },
          isTestRun
        );
      } else {
        await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          {
            type: "text",
            text: { body: bodyWithFooter || "Hello!" },
          },
          isTestRun
        );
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
      currentKey = node.nextNodeKey || null;
    } else if (type === "ASK_QUESTION") {
      await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        {
          type: "text",
          text: { body: bodyWithFooter || "Please share your response:" },
        },
        isTestRun
      );
      finalStatus = "WAITING_INPUT";
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "WAITING",
        summary: `Asked question (${action.validationType || "ANY"})`,
        isTestRun,
      });
      break;
    } else if (type === "LOCATION_REQUEST") {
      await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        {
          type: "interactive",
          interactive: {
            type: "location_request_message",
            body: { text: body || "Please share your location." },
            action: { name: "send_location" },
          },
        },
        isTestRun
      );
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
      if (header)
        interactiveObj.header = { type: "text", text: header.slice(0, 60) };
      if (footer)
        interactiveObj.footer = { text: footer.slice(0, 60) };

      await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        { type: "interactive", interactive: interactiveObj },
        isTestRun
      );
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
    } else if (type === "MULTI_LIST" || type === "DYNAMIC_LIST") {
      let sections: any[] = [];
      if (type === "DYNAMIC_LIST") {
        const listSource = getByPath(vars, action.sourcePath || "");
        const arr = Array.isArray(listSource) ? listSource : [];
        const rows = arr.slice(0, 10).map((item: any, idx: number) => ({
          id: String(getByPath(item, action.idKey || "id") ?? idx + 1),
          title: String(
            getByPath(item, action.titleKey || "name") ?? `Item ${idx + 1}`
          ).slice(0, 24),
          description: String(
            getByPath(item, action.descKey || "description") ?? ""
          ).slice(0, 72),
        }));
        sections = [{ title: action.sectionTitle || "Options", rows }];
      } else {
        sections = Array.isArray(opts.sections) ? opts.sections : [];
      }

      const interactiveObj: any = {
        type: "list",
        body: { text: body || "Please select from the list:" },
        action: {
          button: (opts.buttonText || action.buttonText || "Select").slice(
            0,
            20
          ),
          sections,
        },
      };
      if (header)
        interactiveObj.header = { type: "text", text: header.slice(0, 60) };
      if (footer)
        interactiveObj.footer = { text: footer.slice(0, 60) };

      await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        { type: "interactive", interactive: interactiveObj },
        isTestRun
      );
      finalStatus = "WAITING_INPUT";
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "OUTBOUND",
        status: "WAITING",
        summary: `Sent ${type} menu`,
        isTestRun,
      });
      break;
    } else if (type === "SEND_FLOW_MESSAGE") {
      await sendMetaWhatsappPayload(
        waba,
        customerPhone,
        {
          type: "interactive",
          interactive: {
            type: "flow",
            body: { text: body || "Please complete this form." },
            action: {
              name: "flow",
              parameters: {
                flow_message_version: "3",
                flow_token: `${activeFlow.id}_${Date.now()}`,
                flow_id: node.flowId || action.flowId || "",
                flow_cta: (action.ctaText || "Open Form").slice(0, 20),
                flow_action: action.flowAction || "navigate",
                flow_action_payload: {
                  screen: action.screenId || "FIRST_SCREEN",
                },
              },
            },
          },
        },
        isTestRun
      );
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

      await sendMetaWhatsappPayload(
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
      currentKey = node.nextNodeKey || null;
    } else if (type === "ACTION_BUTTON") {
      const actMode = String(action.actionMode || "SET_VARIABLE").toUpperCase();
      if (actMode === "SET_VARIABLE" && action.variableName) {
        vars[action.variableName] = interpolateVariables(
          action.variableValue,
          vars
        );
        currentKey = node.nextNodeKey || null;
      } else if (actMode === "CONDITION") {
        const left = String(
          interpolateVariables(action.leftOperand, vars)
        ).trim();
        const right = String(
          interpolateVariables(action.rightOperand, vars)
        ).trim();
        const op = String(action.operator || "EQUALS").toUpperCase();

        let passed = false;
        if (op === "EQUALS") passed = left === right;
        else if (op === "NOT_EQUALS") passed = left !== right;
        else if (op === "CONTAINS")
          passed = left.toLowerCase().includes(right.toLowerCase());
        else if (op === "GT") passed = Number(left) > Number(right);
        else if (op === "LT") passed = Number(left) < Number(right);

        currentKey = passed
          ? action.trueNodeKey || node.nextNodeKey || null
          : action.falseNodeKey || node.nextNodeKey || null;
      } else {
        currentKey = node.nextNodeKey || null;
      }

      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "ACTION",
        status: "SUCCESS",
        summary: `Action ${actMode} executed -> next: ${currentKey || "END"}`,
        isTestRun,
      });
    } else if (type === "WEBHOOK_CONFIG") {
      const url = interpolateVariables(action.url, vars);
      const method = String(action.method || "POST").toUpperCase();
      const headersObj = safeJsonParse<Record<string, string>>(
        interpolateVariables(action.headersJson, vars),
        { "Content-Type": "application/json" }
      );
      const reqBodyStr = interpolateVariables(action.bodyJson, vars);

      try {
        const apiRes = await fetch(url, {
          method,
          headers: headersObj,
          body: method !== "GET" && reqBodyStr ? reqBodyStr : undefined,
        });
        const apiJson = await apiRes.json().catch(() => ({}));
        const saveVar = action.responseVariable || "api_response";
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
          status: apiRes.ok ? "SUCCESS" : "FAILED",
          summary: `${method} ${url} -> ${apiRes.status}`,
          payload: apiJson,
          isTestRun,
        });
        currentKey = apiRes.ok
          ? action.successNodeKey || node.nextNodeKey || null
          : action.failedNodeKey || node.nextNodeKey || null;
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
        currentKey = action.failedNodeKey || node.nextNodeKey || null;
      }
    } else if (type === "GOOGLE_SHEET_REPORT") {
      const sheetUrl = interpolateVariables(
        action.webhookUrl || action.url,
        vars
      );
      if (sheetUrl) {
        try {
          await fetch(sheetUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              timestamp: new Date().toISOString(),
              phone: customerPhone,
              variables: vars,
            }),
          });
        } catch {}
      }
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "ACTION",
        status: "SUCCESS",
        summary: "Logged row to Google Sheet endpoint",
        isTestRun,
      });
      currentKey = node.nextNodeKey || null;
    } else if (type === "AGENT_NOTIFICATION") {
      if (bodyWithFooter) {
        await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          { type: "text", text: { body: bodyWithFooter } },
          isTestRun
        );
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
        status: "HANDOVER",
        summary: `Handed over to live agent (${action.agentName || "Support"})`,
        isTestRun,
      });
      if (!isTestRun) break;
      currentKey = node.nextNodeKey || null;
    } else if (type === "DELAY") {
      const delaySec = Math.min(Number(action.seconds || 1), 10);
      if (delaySec > 0) {
        await new Promise((r) => setTimeout(r, delaySec * 1000));
      }
      await logBotStep({
        chatbotId: activeFlow.id,
        customerPhone,
        nodeKey: node.nodeKey,
        nodeType: type,
        direction: "ACTION",
        status: "SUCCESS",
        summary: `Delayed ${action.seconds || 1}s`,
        isTestRun,
      });
      currentKey = node.nextNodeKey || null;
    } else {
      if (bodyWithFooter) {
        await sendMetaWhatsappPayload(
          waba,
          customerPhone,
          { type: "text", text: { body: bodyWithFooter } },
          isTestRun
        );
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
      currentKey = node.nextNodeKey || null;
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
    variables: vars,
  };
}