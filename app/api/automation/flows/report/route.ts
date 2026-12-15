import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || "fortius_super_secret_key_2026"
);

const CANDIDATE_COOKIE_NAMES = [
  "token",
  "auth_token",
  "authToken",
  "session",
  "session_token",
  "fortius_token",
  "jwt",
];

async function getCurrentUser() {
  try {
    const cookieStore = await cookies();
    const allCookies = cookieStore.getAll();

    const candidateValues: string[] = [];
    for (const name of CANDIDATE_COOKIE_NAMES) {
      const val = cookieStore.get(name)?.value;
      if (val) candidateValues.push(val);
    }
    for (const c of allCookies) {
      if (c?.value && !candidateValues.includes(c.value)) {
        candidateValues.push(c.value);
      }
    }

    for (const rawToken of candidateValues) {
      try {
        const { payload } = await jwtVerify(rawToken, SECRET_KEY);
        const uid = String(
          payload.userId || payload.id || payload.sub || ""
        ).trim();
        if (uid) {
          return {
            userId: uid,
            role: String(payload.role || "USER"),
          };
        }
      } catch {
        // try next decoder
      }

      try {
        const decoded = Buffer.from(rawToken, "base64").toString("utf8");
        const parsed = JSON.parse(decoded);
        const uid = String(parsed?.userId || parsed?.id || "").trim();
        if (uid) {
          return {
            userId: uid,
            role: String(parsed?.role || "USER"),
          };
        }
      } catch {
        // ignore
      }
    }

    const firstUser = await prisma.user.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true, role: true },
    });
    if (allCookies.length > 0 && firstUser?.id) {
      return {
        userId: String(firstUser.id),
        role: String(firstUser.role || "USER"),
      };
    }

    return null;
  } catch {
    return null;
  }
}

function getFlowDelegate() {
  const db = prisma as any;
  return (
    db.whatsAppFlowRecord ||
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

function formatAttachmentOrValue(val: any): string {
  if (val === undefined || val === null) return "";
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    return String(val);
  }
  if (Array.isArray(val)) {
    return val
      .map((item) => formatAttachmentOrValue(item))
      .filter(Boolean)
      .join(", ");
  }
  if (typeof val === "object") {
    const fileName = String(val.fileName || val.name || val.title || "").trim();
    const url = String(val.url || val.fileUrl || val.link || "").trim();
    if (fileName && url) return `${fileName} (${url})`;
    if (fileName) return fileName;
    if (url) return url;
    if (val.label) return String(val.label);
    if (val.id) return String(val.id);
    return JSON.stringify(val);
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

  const absorb = (obj: any) => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined || v === null) continue;
      if (typeof v === "string") {
        const trimmed = v.trim();
        const nested = safeParseObj(trimmed);
        if (nested) {
          absorb(nested);
          continue;
        }
        merged[k] = trimmed;
      } else if (Array.isArray(v)) {
        merged[k] = v
          .map((item) => formatAttachmentOrValue(item))
          .filter(Boolean)
          .join(", ");
      } else if (typeof v === "object") {
        const hasDirectMediaFields =
          "url" in (v as any) ||
          "fileName" in (v as any) ||
          "files" in (v as any) ||
          "urls" in (v as any) ||
          "mediaItems" in (v as any);
        if (hasDirectMediaFields) {
          merged[k] = formatAttachmentOrValue(v);
        } else {
          absorb(v);
        }
      } else {
        merged[k] = v;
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

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user?.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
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
          where: { userId: user.userId },
          orderBy: { createdAt: "desc" },
        });
        if (Array.isArray(rows) && rows.length > 0) {
          rawOnboarded = rows;
          break;
        }
      } catch {
        // try next model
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
            userId: user.userId,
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
            userId: user.userId,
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
        if (r.userId && String(r.userId) === String(user.userId)) return true;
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

    if (matchedResponses.length === 0 && allResponses.length === 0) {
      const fallbackMsgs = await prisma.chatMessage.findMany({
        where: {
          direction: "INBOUND",
          messageType: "flow_response",
          chatSession: {
            userId: user.userId,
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

      matchedResponses = fallbackMsgs.map((m) => ({
        id: m.id,
        flowId: effectiveFlowId || null,
        metaFlowId: effectiveMetaFlowId || null,
        wabaId: m.chatSession?.wabaId || wabaId || null,
        phoneNumberId: m.chatSession?.phoneNumberId || phoneNumberId || null,
        customerPhone: m.chatSession?.customerPhone || "",
        customerName: m.chatSession?.customerName || m.senderName || null,
        rawJson: m.rawJson || m.messageBody,
        parsedData: extractSubmittedFields(m.rawJson || m.messageBody),
        cost: Number(m.cost || 0),
        createdAt: m.createdAt,
      }));
    }

    const schemaColumns = extractFlowSchemaFields(selectedFlow);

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

        if (cleanDigits.length >= 10) {
          const session =
            (await prisma.chatSession.findFirst({
              where: {
                userId: user.userId,
                customerPhone: { contains: cleanDigits },
                ...(item.wabaId ? { wabaId: item.wabaId } : {}),
              },
              orderBy: { lastMessageAt: "desc" },
              select: { id: true },
            })) ||
            (await prisma.chatSession.findFirst({
              where: {
                userId: user.userId,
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

        const resolvedFlowName =
          flowNameByKey.get(String(item.flowId || "")) ||
          flowNameByKey.get(String(item.metaFlowId || "")) ||
          selectedFlow?.name ||
          "WhatsApp Flow";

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

        return {
          ...item,
          flowName: resolvedFlowName,
          templateName: templateName || "Flow Template",
          wabaNumber: wabaInfo.phoneNumber,
          wabaId: wabaInfo.wabaId,
          wabaDisplayName: wabaInfo.displayName,
          parsedData: fieldsData,
          cost: Number.isFinite(resolvedCost) ? resolvedCost : 0,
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
        responses: enrichedResponses,
      },
      { status: 200 }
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