import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant-auth";

function getFlowDelegate() {
  const db = prisma as any;
  return (
    db.whatsAppFlowRecord ||
    db.whatsappFlowRecord ||
    db.whatsAppFlow ||
    db.whatsappFlow ||
    db.flow ||
    null
  );
}

function getFlowResponseDelegate() {
  const db = prisma as any;
  return (
    db.whatsAppFlowResponse ||
    db.whatsappFlowResponse ||
    db.flowResponse ||
    db.whatsappFlowSubmission ||
    null
  );
}

function safeParseObj(input: any): Record<string, any> | null {
  if (!input) return null;
  if (typeof input === "object" && !Array.isArray(input)) return input;
  if (typeof input === "string") {
    let current = input.trim();
    for (let i = 0; i < 3; i++) {
      try {
        const parsed = JSON.parse(current);
        if (typeof parsed === "string") {
          current = parsed.trim();
          continue;
        }
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
        return null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function formatAttachmentOrValue(
  val: any,
  seen: WeakSet<object> = new WeakSet()
): string {
  if (val === undefined || val === null) return "";
  if (
    typeof val === "string" ||
    typeof val === "number" ||
    typeof val === "boolean"
  ) {
    return String(val);
  }
  if (Array.isArray(val)) {
    if (seen.has(val)) return "";
    seen.add(val);
    return val
      .map((item) => formatAttachmentOrValue(item, seen))
      .filter(Boolean)
      .join(", ");
  }
  if (typeof val === "object") {
    if (seen.has(val)) return "";
    seen.add(val);

    if (Array.isArray(val.items) && val.items.length > 0) {
      return formatAttachmentOrValue(val.items, seen);
    }
    if (Array.isArray(val.attachments) && val.attachments.length > 0) {
      return formatAttachmentOrValue(val.attachments, seen);
    }
    if (Array.isArray(val.files) && val.files.length > 0) {
      return formatAttachmentOrValue(val.files, seen);
    }
    if (Array.isArray(val.mediaItems) && val.mediaItems.length > 0) {
      return formatAttachmentOrValue(val.mediaItems, seen);
    }
    const fileName = String(
      val.fileName ||
        val.filename ||
        val.originalName ||
        val.name ||
        val.title ||
        ""
    ).trim();
    const url = String(
      val.url ||
        val.fileUrl ||
        val.mediaUrl ||
        val.cdnUrl ||
        val.link ||
        ""
    ).trim();
    if (fileName && url) return `${fileName} (${url})`;
    if (fileName) return fileName;
    if (url) return url;
    if (val.label) return String(val.label);
    if (val.id) return String(val.id);
    try {
      return JSON.stringify(val);
    } catch {
      return "";
    }
  }
  return String(val);
}

function extractSubmittedFields(rawInput: any): Record<string, any> {
  const merged: Record<string, any> = {};
  if (!rawInput) return merged;

  const root =
    typeof rawInput === "string" ? safeParseObj(rawInput) : rawInput;

  if (!root && typeof rawInput === "string") {
    for (const line of rawInput.split(/\r?\n/)) {
      const idx = line.indexOf(":");
      if (idx > 0 && idx < 60) {
        const k = line.slice(0, idx).trim();
        const v = line.slice(idx + 1).trim();
        if (k && v) merged[k] = v;
      }
    }
    return merged;
  }

  if (!root || typeof root !== "object") return merged;

  const seen = new WeakSet<object>();

  const setIfMeaningful = (key: string, candidate: any) => {
    const existing = merged[key];
    const hasExisting =
      existing !== undefined &&
      existing !== null &&
      String(existing).trim() !== "";
    const hasCandidate =
      candidate !== undefined &&
      candidate !== null &&
      String(candidate).trim() !== "";

    if (hasCandidate && !hasExisting) {
      merged[key] = candidate;
    } else if (!hasExisting && merged[key] === undefined) {
      merged[key] = candidate;
    }
  };

  const absorb = (obj: any) => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;
    if (seen.has(obj)) return;
    seen.add(obj);

    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined || v === null) continue;
      if (typeof v === "string") {
        const trimmed = v.trim();
        const nested = safeParseObj(trimmed);
        if (nested) {
          absorb(nested);
          continue;
        }
        setIfMeaningful(k, trimmed);
      } else if (Array.isArray(v)) {
        const formatted = v
          .map((item) => formatAttachmentOrValue(item, seen))
          .filter(Boolean)
          .join(", ");
        setIfMeaningful(k, formatted);
      } else if (typeof v === "object") {
        const objAny = v as Record<string, any>;
        const hasDirectMediaFields =
          "url" in objAny ||
          "fileUrl" in objAny ||
          "mediaUrl" in objAny ||
          "cdnUrl" in objAny ||
          "fileName" in objAny ||
          "filename" in objAny ||
          "originalName" in objAny ||
          "files" in objAny ||
          "urls" in objAny ||
          "mediaItems" in objAny ||
          "attachments" in objAny ||
          "items" in objAny;
        if (hasDirectMediaFields) {
          setIfMeaningful(k, formatAttachmentOrValue(v, seen));
        } else {
          absorb(v);
        }
      } else {
        setIfMeaningful(k, v);
      }
    }
  };

  const priorityKeys = [
    "nfm_reply",
    "response_json",
    "parsedData",
    "fields",
    "values",
    "answers",
    "data",
    "body",
    "payload",
  ];
  for (const pk of priorityKeys) {
    if ((root as any)[pk]) absorb((root as any)[pk]);
  }
  absorb(root);

  return merged;
}

function extractFlowSchemaFields(flow: any): {
  key: string;
  label: string;
  screenTitle: string;
  optionsMap: Record<string, string>;
  aliases: string[];
}[] {
  if (!flow) return [];

  const result: {
    key: string;
    label: string;
    screenTitle: string;
    optionsMap: Record<string, string>;
    aliases: string[];
  }[] = [];
  const seen = new Set<string>();

  const nonInputTypes = new Set([
    "large_heading",
    "small_heading",
    "caption",
    "body",
    "image",
    "video",
    "document",
    "TextHeading",
    "TextSubheading",
    "TextBody",
    "TextCaption",
    "Image",
    "Video",
    "Document",
    "Footer",
    "EmbeddedLink",
  ]);

  let parsedFlow: any = null;
  if (Array.isArray(flow.screens) && flow.screens.length > 0) {
    parsedFlow = { screens: flow.screens };
  } else if (typeof flow.flowJson === "string" && flow.flowJson.trim()) {
    parsedFlow = safeParseObj(flow.flowJson);
  } else if (flow.metaPayload && typeof flow.metaPayload === "object") {
    parsedFlow = flow.metaPayload;
  }

  const screens = Array.isArray(parsedFlow?.screens)
    ? parsedFlow.screens
    : Array.isArray(parsedFlow)
    ? parsedFlow
    : [];

  const visitNode = (node: any, screenTitle: string) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach((child) => visitNode(child, screenTitle));
      return;
    }

    const type = String(node.type || "");
    if (!nonInputTypes.has(type)) {
      const rawName = String(node.name || node.id || "").trim();
      const rawLabel = String(
        node.label || node.text || node.title || rawName
      ).trim();

      if (rawName || rawLabel) {
        const cleanId = rawName.replace(/[^a-zA-Z0-9_]+/g, "_");
        const labelSlug = rawLabel
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, "");
        const primaryKey = cleanId || labelSlug;

        if (primaryKey && !seen.has(primaryKey)) {
          seen.add(primaryKey);

          const optionsMap: Record<string, string> = {};
          const dataSource =
            node["data-source"] || node.dataSource || node.options || [];
          if (Array.isArray(dataSource)) {
            for (const opt of dataSource) {
              if (typeof opt === "string") {
                optionsMap[opt] = opt;
              } else if (opt && typeof opt === "object") {
                const optId = String(opt.id || opt.value || "").trim();
                const optTitle = String(
                  opt.title || opt.label || optId
                ).trim();
                if (optId) optionsMap[optId] = optTitle;
              }
            }
          }

          result.push({
            key: primaryKey,
            label: rawLabel || primaryKey.replace(/_/g, " "),
            screenTitle,
            optionsMap,
            aliases: Array.from(
              new Set(
                [primaryKey, rawName, cleanId, labelSlug, rawLabel]
                  .map((s) => String(s || "").trim())
                  .filter(Boolean)
              )
            ),
          });
        }
      }
    }

    if (Array.isArray(node.components)) {
      visitNode(node.components, screenTitle);
    }
    if (node.layout?.children) {
      visitNode(node.layout.children, screenTitle);
    }
    if (Array.isArray(node.children)) {
      visitNode(node.children, screenTitle);
    }
  };

  for (const scr of screens) {
    const scrTitle = String(scr?.title || scr?.id || "Screen").trim();
    visitNode(scr, scrTitle);
  }

  return result;
}

function buildWabaInfo(
  acc: any,
  fallbackWabaId?: string,
  fallbackPhoneId?: string
) {
  const phoneNumber = String(
    acc?.displayPhone ||
      acc?.phoneNumber ||
      acc?.whatsappNumber ||
      acc?.phone ||
      ""
  ).trim();
  const wabaId = String(
    acc?.wabaId || acc?.waba_id || fallbackWabaId || ""
  ).trim();
  const phoneNumberId = String(
    acc?.phoneNumberId || acc?.phone_number_id || fallbackPhoneId || ""
  ).trim();
  const displayName = String(
    acc?.displayName ||
      acc?.verifiedName ||
      acc?.businessName ||
      acc?.name ||
      ""
  ).trim();

  const labelParts = [
    phoneNumber || (phoneNumberId ? `Phone ID: ${phoneNumberId}` : ""),
    wabaId ? `WABA: ${wabaId}` : "",
    displayName,
  ].filter(Boolean);

  return {
    phoneNumber: phoneNumber || phoneNumberId || "-",
    wabaId: wabaId || "-",
    phoneNumberId: phoneNumberId || null,
    displayName: displayName || "WABA Account",
    label: labelParts.length > 0 ? labelParts.join(" | ") : "WABA Account",
  };
}

function detectCategoryFromText(text: string): string {
  const upper = String(text || "").toUpperCase();
  if (upper.includes("MARKETING")) return "MARKETING";
  if (upper.includes("UTILITY")) return "UTILITY";
  if (upper.includes("SERVICE")) return "SERVICE";
  if (upper.includes("AUTHENTICATION") || upper.includes("AUTH"))
    return "AUTHENTICATION";
  return "SERVICE";
}

export async function GET(req: Request) {
  try {
    const tenant = await getTenantContext();
    const userId = String(
      (tenant as any)?.userId || (tenant as any)?.id || ""
    ).trim();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const flowId = String(searchParams.get("flowId") || "").trim();
    const metaFlowId = String(searchParams.get("metaFlowId") || "").trim();
    const wabaId = String(searchParams.get("wabaId") || "").trim();
    const phoneNumberId = String(
      searchParams.get("phoneNumberId") || ""
    ).trim();

    const dbAny = prisma as any;
    const flowDelegate = getFlowDelegate();
    const responseDelegate = getFlowResponseDelegate();

    let rawOnboarded: any[] = [];
    const channelModels = [
      dbAny.wabaAccount,
      dbAny.whatsappAccount,
      dbAny.wabaNumber,
      dbAny.whatsAppAccount,
    ].filter((m) => m?.findMany);

    for (const model of channelModels) {
      try {
        const rows = await model.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
        });
        if (Array.isArray(rows) && rows.length > 0) {
          rawOnboarded = rows;
          break;
        }
      } catch {
        // Try next model
      }
    }

    const uniqueNumbersMap = new Map<string, any>();
    const channelByWaba = new Map<string, any>();
    const channelByPhoneId = new Map<string, any>();

    for (const acc of rawOnboarded) {
      const info = buildWabaInfo(acc);
      const uniqueKey =
        info.phoneNumberId || info.wabaId || String(acc?.id || "");
      if (!uniqueKey) continue;

      const entry = {
        id: String(acc.id || uniqueKey),
        wabaId: info.wabaId !== "-" ? info.wabaId : "",
        phoneNumberId: info.phoneNumberId,
        displayPhone: info.phoneNumber,
        displayName: info.displayName,
        label: info.label,
      };

      if (!uniqueNumbersMap.has(uniqueKey)) {
        uniqueNumbersMap.set(uniqueKey, entry);
      }
      if (entry.wabaId && !channelByWaba.has(entry.wabaId)) {
        channelByWaba.set(entry.wabaId, entry);
      }
      if (entry.phoneNumberId && !channelByPhoneId.has(entry.phoneNumberId)) {
        channelByPhoneId.set(entry.phoneNumberId, entry);
      }
    }

    const onboardedNumbers = Array.from(uniqueNumbersMap.values());
    const allowedWabaIds = new Set(
      onboardedNumbers.map((n) => n.wabaId).filter(Boolean)
    );
    const allowedPhoneIds = new Set(
      onboardedNumbers.map((n) => n.phoneNumberId).filter(Boolean)
    );

    let flows: any[] = [];
    if (flowDelegate?.findMany) {
      try {
        flows = await flowDelegate.findMany({
          where: {
            userId,
            ...(wabaId ? { wabaId } : {}),
          },
          orderBy: { updatedAt: "desc" },
        });
      } catch {
        flows = [];
      }
    }

    let allResponses: any[] = [];
    if (responseDelegate?.findMany) {
      try {
        allResponses = await responseDelegate.findMany({
          where: {
            userId,
            ...(wabaId ? { wabaId } : {}),
            ...(phoneNumberId ? { phoneNumberId } : {}),
          },
          orderBy: { createdAt: "desc" },
          take: 500,
        });
      } catch {
        allResponses = [];
      }
    }

    if (allowedWabaIds.size > 0 || allowedPhoneIds.size > 0) {
      allResponses = allResponses.filter((r) => {
        if (r.userId && String(r.userId) === userId) return true;
        const rWaba = String(r.wabaId || "");
        const rPhoneId = String(r.phoneNumberId || "");
        return (
          (rWaba && allowedWabaIds.has(rWaba)) ||
          (rPhoneId && allowedPhoneIds.has(rPhoneId))
        );
      });
    }

    const knownFlowKeys = new Set(
      flows.flatMap((f) => [f.id, f.metaFlowId].filter(Boolean).map(String))
    );
    for (const r of allResponses) {
      const rFlowId = String(r.flowId || "").trim();
      const rMetaId = String(r.metaFlowId || "").trim();
      const key = rFlowId || rMetaId;
      if (key && !knownFlowKeys.has(key)) {
        knownFlowKeys.add(key);
        flows.push({
          id: rFlowId || rMetaId,
          metaFlowId: rMetaId || null,
          name: rMetaId ? `Flow (${rMetaId})` : `Flow (${rFlowId})`,
          status: "PUBLISHED",
          wabaId: r.wabaId || null,
          screens: [],
        });
      }
    }

    const selectedFlow =
      flows.find((f) => flowId && String(f.id) === flowId) ||
      flows.find((f) => metaFlowId && String(f.metaFlowId) === metaFlowId) ||
      flows[0] ||
      null;

    const effectiveFlowId = flowId || selectedFlow?.id || "";
    const effectiveMetaFlowId = metaFlowId || selectedFlow?.metaFlowId || "";

    const flowNameByKey = new Map<string, string>();
    for (const f of flows) {
      if (f.id) flowNameByKey.set(String(f.id), String(f.name || "Flow"));
      if (f.metaFlowId)
        flowNameByKey.set(String(f.metaFlowId), String(f.name || "Flow"));
    }

    let matchedResponses = allResponses;
    if (effectiveFlowId || effectiveMetaFlowId) {
      matchedResponses = allResponses.filter((r) => {
        const matchId =
          effectiveFlowId && String(r.flowId || "") === String(effectiveFlowId);
        const matchMeta =
          effectiveMetaFlowId &&
          String(r.metaFlowId || "") === String(effectiveMetaFlowId);
        return Boolean(matchId || matchMeta);
      });
    }

    if (matchedResponses.length === 0) {
      const fallbackMsgs = await prisma.chatMessage.findMany({
        where: {
          direction: "INBOUND",
          messageType: "flow_response",
          chatSession: {
            userId,
            ...(wabaId ? { wabaId } : {}),
            ...(phoneNumberId ? { phoneNumberId } : {}),
          },
        },
        include: {
          chatSession: {
            select: {
              id: true,
              customerPhone: true,
              customerName: true,
              wabaId: true,
              phoneNumberId: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 150,
      });

      const mappedFallback = fallbackMsgs.map((m) => {
        const parsedRaw =
          safeParseObj((m as any).rawJson) || safeParseObj(m.messageBody);
        const msgFlowId = String(
          parsedRaw?.flowId || parsedRaw?.flow_id || effectiveFlowId || ""
        ).trim();
        const msgMetaId = String(
          parsedRaw?.metaFlowId ||
            parsedRaw?.flow_id ||
            effectiveMetaFlowId ||
            ""
        ).trim();

        return {
          id: m.id,
          flowId: msgFlowId || null,
          metaFlowId: msgMetaId || null,
          wabaId: m.chatSession?.wabaId || wabaId || null,
          phoneNumberId: m.chatSession?.phoneNumberId || phoneNumberId || null,
          customerPhone: m.chatSession?.customerPhone || "",
          customerName: m.chatSession?.customerName || m.senderName || null,
          rawJson: (m as any).rawJson || m.messageBody,
          parsedData: extractSubmittedFields(
            (m as any).rawJson || m.messageBody
          ),
          cost: Number((m as any).cost || 0),
          createdAt: m.createdAt,
        };
      });

      matchedResponses =
        effectiveFlowId || effectiveMetaFlowId
          ? mappedFallback.filter((item) => {
              const matchId =
                effectiveFlowId &&
                String(item.flowId || "") === String(effectiveFlowId);
              const matchMeta =
                effectiveMetaFlowId &&
                String(item.metaFlowId || "") === String(effectiveMetaFlowId);
              return Boolean(matchId || matchMeta);
            })
          : mappedFallback;
    }

    const schemaColumns = extractFlowSchemaFields(selectedFlow);

    // Fetch recent flow-related wallet transactions for live cost fallback
    let flowWalletTxns: any[] = [];
    try {
      flowWalletTxns = await prisma.walletTransaction.findMany({
        where: {
          userId,
          amount: { lt: 0 },
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      });
    } catch {
      flowWalletTxns = [];
    }

    const categorySummaryMap = new Map<
      string,
      { category: string; count: number; totalCost: number }
    >();
    const sourceSummaryMap = new Map<
      string,
      { source: string; count: number; totalCost: number }
    >();

    const enrichedResponses = await Promise.all(
      matchedResponses.map(async (item: any) => {
        const cleanDigits = String(item.customerPhone || "")
          .replace(/\D/g, "")
          .slice(-10);

        let lastRevertText: string | null = null;
        let lastRevertAt: string | null = null;
        let revertCount = 0;
        let templateName: string | null =
          item.templateName || item.campaignName || null;
        let resolvedCost = Number(
          item.cost ?? item.amount ?? item.charge ?? 0
        );
        let rateCategory = "SERVICE";
        let billingSource = "FLOW_SUBMISSION";

        if (cleanDigits.length >= 10) {
          const session =
            (await prisma.chatSession.findFirst({
              where: {
                userId,
                customerPhone: { contains: cleanDigits },
                ...(item.wabaId ? { wabaId: item.wabaId } : {}),
              },
              orderBy: { lastMessageAt: "desc" },
              select: { id: true },
            })) ||
            (await prisma.chatSession.findFirst({
              where: {
                userId,
                customerPhone: { contains: cleanDigits },
              },
              orderBy: { lastMessageAt: "desc" },
              select: { id: true },
            }));

          if (session) {
            if (!templateName || resolvedCost <= 0) {
              const priorOutbound = await prisma.chatMessage.findFirst({
                where: {
                  chatSessionId: session.id,
                  direction: "OUTBOUND",
                  createdAt: { lte: new Date(item.createdAt) },
                },
                orderBy: { createdAt: "desc" },
                select: {
                  templateName: true,
                  cost: true,
                },
              });
              if (!templateName && priorOutbound?.templateName) {
                templateName = priorOutbound.templateName;
              }
              if (
                resolvedCost <= 0 &&
                Number(priorOutbound?.cost || 0) > 0
              ) {
                resolvedCost = Number(priorOutbound?.cost || 0);
              }
            }

            const revertsAfterSubmit = await prisma.chatMessage.findMany({
              where: {
                chatSessionId: session.id,
                direction: "INBOUND",
                messageType: { not: "flow_response" },
                createdAt: { gte: new Date(item.createdAt) },
              },
              orderBy: { createdAt: "desc" },
              take: 20,
              select: {
                messageBody: true,
                messageType: true,
                createdAt: true,
              },
            });

            revertCount = revertsAfterSubmit.length;
            const latestRevert = revertsAfterSubmit[0];
            if (latestRevert) {
              lastRevertText =
                latestRevert.messageBody || `[${latestRevert.messageType}]`;
              lastRevertAt = latestRevert.createdAt.toISOString();
            }
          }
        }

        const resolvedFlowName =
          flowNameByKey.get(String(item.flowId || "")) ||
          flowNameByKey.get(String(item.metaFlowId || "")) ||
          selectedFlow?.name ||
          "WhatsApp Flow";

        const matchedTxn = flowWalletTxns.find((tx: any) => {
          const desc = String(tx?.description || "");
          const ref = String(tx?.referenceId || "");
          const matchesFlow =
            (resolvedFlowName && desc.includes(resolvedFlowName)) ||
            (item.flowId && desc.includes(String(item.flowId))) ||
            (item.metaFlowId &&
              (desc.includes(String(item.metaFlowId)) ||
                ref.includes(String(item.metaFlowId))));
          const matchesPhone =
            cleanDigits.length >= 10 && desc.includes(cleanDigits);
          return matchesFlow || matchesPhone;
        });

        if (matchedTxn) {
          const desc = String(matchedTxn.description || "");
          rateCategory = detectCategoryFromText(desc);
          if (desc.includes("FLOW_TEST_SEND")) {
            billingSource = "FLOW_TEST_SEND";
          } else if (desc.includes("FLOW_CHATBOT")) {
            billingSource = "FLOW_CHATBOT";
          } else if (desc.includes("FLOW_CAMPAIGN")) {
            billingSource = "FLOW_CAMPAIGN";
          }
          if (resolvedCost <= 0) {
            resolvedCost = Math.abs(Number(matchedTxn.amount || 0));
          }
        }

        const fieldsData: Record<string, any> = {
          ...extractSubmittedFields(item.messageBody),
          ...extractSubmittedFields(item.responsePayload),
          ...extractSubmittedFields(item.rawJson),
          ...extractSubmittedFields(item.parsedData),
        };

        for (const col of schemaColumns) {
          let resolvedValue: any = undefined;
          for (const alias of col.aliases) {
            if (
              fieldsData[alias] !== undefined &&
              fieldsData[alias] !== null &&
              fieldsData[alias] !== ""
            ) {
              resolvedValue = fieldsData[alias];
              break;
            }
          }

          if (resolvedValue !== undefined && resolvedValue !== null) {
            if (Object.keys(col.optionsMap).length > 0) {
              resolvedValue = String(resolvedValue)
                .split(",")
                .map((part) => {
                  const trimmed = part.trim();
                  return col.optionsMap[trimmed] || trimmed;
                })
                .join(", ");
            }
            fieldsData[col.key] = resolvedValue;
          }
        }

        const matchedChannel =
          (item.phoneNumberId &&
            channelByPhoneId.get(String(item.phoneNumberId))) ||
          (item.wabaId && channelByWaba.get(String(item.wabaId))) ||
          null;

        const wabaInfo = buildWabaInfo(
          matchedChannel,
          item.wabaId || wabaId,
          item.phoneNumberId || phoneNumberId
        );

        const safeCost = Number.isFinite(resolvedCost) ? resolvedCost : 0;

        const prevCat = categorySummaryMap.get(rateCategory) || {
          category: rateCategory,
          count: 0,
          totalCost: 0,
        };
        categorySummaryMap.set(rateCategory, {
          category: rateCategory,
          count: prevCat.count + 1,
          totalCost: Number((prevCat.totalCost + safeCost).toFixed(4)),
        });

        const prevSrc = sourceSummaryMap.get(billingSource) || {
          source: billingSource,
          count: 0,
          totalCost: 0,
        };
        sourceSummaryMap.set(billingSource, {
          source: billingSource,
          count: prevSrc.count + 1,
          totalCost: Number((prevSrc.totalCost + safeCost).toFixed(4)),
        });

        return {
          ...item,
          flowName: resolvedFlowName,
          templateName: templateName || "Flow Template",
          wabaNumber: wabaInfo.phoneNumber,
          wabaId: wabaInfo.wabaId,
          wabaDisplayName: wabaInfo.displayName,
          parsedData: fieldsData,
          cost: safeCost,
          rateCategory,
          billingSource,
          revertCount,
          lastRevertText,
          lastRevertAt,
        };
      })
    );

    const totalFlowCost = Number(
      enrichedResponses
        .reduce((acc, row) => acc + Number(row.cost || 0), 0)
        .toFixed(4)
    );

    return NextResponse.json(
      {
        success: true,
        onboardedNumbers,
        flows,
        selectedFlow,
        schemaColumns,
        totalFlowCost,
        categorySummary: Array.from(categorySummaryMap.values()),
        sourceSummary: Array.from(sourceSummaryMap.values()),
        responses: enrichedResponses,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: any) {
    console.error("Flow Report GET Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to load flow report",
      },
      { status: 500 }
    );
  }
}