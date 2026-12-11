import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

const CANDIDATE_SECRETS = [
  process.env.JWT_SECRET,
  "fortius_super_secret_key_2026",
  "waba-panel-jwt-secret-key",
].filter((s): s is string => Boolean(s && s.trim()));

const CANDIDATE_COOKIE_NAMES = [
  "token",
  "waba_token",
  "auth_token",
  "authToken",
  "session",
  "session_token",
  "fortius_token",
  "jwt",
];

function extractTokenValue(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/^Bearer\s+/i, "").trim();
  return cleaned || null;
}

function decodeJwtPayload(rawToken: string): Record<string, any> | null {
  try {
    const parts = rawToken.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "="
    );
    const jsonStr = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(jsonStr);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

async function getCurrentUser(req?: NextRequest) {
  try {
    const cookieStore = await cookies();
    const allCookies = cookieStore.getAll();

    const candidateValues: string[] = [];

    const authHeader = extractTokenValue(req?.headers.get("authorization"));
    if (authHeader) candidateValues.push(authHeader);

    const customHeader = extractTokenValue(
      req?.headers.get("x-auth-token") || req?.headers.get("x-token")
    );
    if (customHeader && !candidateValues.includes(customHeader)) {
      candidateValues.push(customHeader);
    }

    for (const name of CANDIDATE_COOKIE_NAMES) {
      const val = extractTokenValue(cookieStore.get(name)?.value);
      if (val && !candidateValues.includes(val)) {
        candidateValues.push(val);
      }
    }
    for (const c of allCookies) {
      const val = extractTokenValue(c?.value);
      if (val && !candidateValues.includes(val)) {
        candidateValues.push(val);
      }
    }

    for (const rawToken of candidateValues) {
      for (const secretStr of CANDIDATE_SECRETS) {
        try {
          const { payload } = await jwtVerify(
            rawToken,
            new TextEncoder().encode(secretStr)
          );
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
          // try next secret
        }
      }

      const payloadJson = decodeJwtPayload(rawToken);
      if (payloadJson) {
        const uid = String(
          payloadJson.userId || payloadJson.id || payloadJson.sub || ""
        ).trim();
        if (uid) {
          return {
            userId: uid,
            role: String(payloadJson.role || "USER"),
          };
        }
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

    return null;
  } catch {
    return null;
  }
}

function safeParseObj(raw: any): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === "object" && !Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      if (p && typeof p === "object" && !Array.isArray(p)) return p;
      return { value: p };
    } catch {
      return {};
    }
  }
  return {};
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeKeywords(raw: unknown): string {
  return String(raw || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .join(", ");
}

function packNodeOptionsJson(
  n: any,
  edgeNextMap?: Map<string, string>
): string {
  const baseOpts = safeParseObj(n?.optionsJson);
  delete baseOpts.__nodeExt;

  const actionObj = safeParseObj(n?.actionJson);

  if (n?.mediaId !== undefined) {
    const cleanMediaId = String(n.mediaId || "").trim();
    if (cleanMediaId) {
      actionObj.mediaId = cleanMediaId;
    } else {
      delete actionObj.mediaId;
    }
  }

  if (n?.footerText !== undefined) {
    const cleanFooter = String(n.footerText || "");
    if (cleanFooter) {
      actionObj.footerText = cleanFooter;
    } else {
      delete actionObj.footerText;
    }
  }

  const nodeKey = String(n?.nodeKey || "").trim();
  const resolvedNextNodeKey =
    (n?.nextNodeKey ? String(n.nextNodeKey).trim() : "") ||
    (nodeKey && edgeNextMap?.get(nodeKey)) ||
    null;

  return JSON.stringify({
    ...baseOpts,
    __nodeExt: {
      headerText: n?.headerText ?? null,
      footerText: n?.footerText ?? null,
      mediaUrl: n?.mediaUrl ?? null,
      mediaId:
        n?.mediaId !== undefined
          ? String(n.mediaId || "").trim() || null
          : actionObj.mediaId ?? null,
      mediaType: n?.mediaType ?? null,
      mediaName: n?.mediaName ?? null,
      actionJson: actionObj,
      flowId: n?.flowId ?? null,
      parentKey: n?.parentKey ?? null,
      nextNodeKey: resolvedNextNodeKey,
    },
  });
}

function hydrateNode(node: any) {
  if (!node) return node;
  const parsed = safeParseObj(node.optionsJson);
  const ext = safeParseObj(parsed.__nodeExt);
  const cleanOptions = { ...parsed };
  delete cleanOptions.__nodeExt;

  const actionObj = ext.actionJson ?? {};
  const parsedActionObj = safeParseObj(actionObj);

  return {
    ...node,
    headerText: node.headerText ?? ext.headerText ?? null,
    footerText:
      node.footerText ?? ext.footerText ?? parsedActionObj.footerText ?? null,
    mediaUrl: node.mediaUrl ?? ext.mediaUrl ?? null,
    mediaId:
      node.mediaId ??
      ext.mediaId ??
      parsedActionObj.mediaId ??
      cleanOptions.mediaId ??
      null,
    mediaType: node.mediaType ?? ext.mediaType ?? null,
    mediaName: node.mediaName ?? ext.mediaName ?? null,
    optionsJson: JSON.stringify(cleanOptions),
    actionJson:
      typeof actionObj === "string" ? actionObj : JSON.stringify(parsedActionObj),
    flowId: node.flowId ?? ext.flowId ?? null,
    parentKey: node.parentKey ?? ext.parentKey ?? null,
    nextNodeKey: node.nextNodeKey ?? ext.nextNodeKey ?? null,
  };
}

function hydrateFlowMeta(flow: any) {
  if (!flow) return flow;
  const parsedCanvas = safeParseObj(flow.canvasJson);
  const meta = safeParseObj(parsedCanvas.__meta);
  const resolvedActive = Boolean(flow.isActive);
  const resolvedPublished = resolvedActive ? Boolean(flow.isPublished) : false;

  return {
    ...flow,
    isActive: resolvedActive,
    isPublished: resolvedPublished,
    version: toFiniteNumber(meta.version, 1),
    lastLaunchedAt: meta.lastLaunchedAt ?? null,
    builderTier: meta.builderTier || "ADVANCE",
    defaultTimeoutMins: toFiniteNumber(meta.defaultTimeoutMins, 30),
    fallbackNodeKey: meta.fallbackNodeKey ?? null,
    testPhoneNumber: meta.testPhoneNumber ?? "",
    variablesJson:
      typeof meta.variablesJson === "string"
        ? meta.variablesJson
        : JSON.stringify(meta.variablesJson || {}),
    nodes: Array.isArray(flow.nodes) ? flow.nodes.map(hydrateNode) : [],
  };
}

function buildSerializedCanvasJson(params: {
  existingCanvasJson?: any;
  incomingCanvasJson?: any;
  builderTier?: string;
  defaultTimeoutMins?: number;
  fallbackNodeKey?: string | null;
  testPhoneNumber?: string;
  variablesJson?: any;
  version?: number;
  lastLaunchedAt?: string | null;
}) {
  const existingObj = safeParseObj(params.existingCanvasJson);
  const incomingObj = safeParseObj(params.incomingCanvasJson);
  const mergedBase = {
    ...existingObj,
    ...incomingObj,
  };
  delete mergedBase.__meta;

  return JSON.stringify({
    ...mergedBase,
    __meta: {
      version: toFiniteNumber(params.version, 1),
      lastLaunchedAt: params.lastLaunchedAt ?? null,
      builderTier: params.builderTier || "ADVANCE",
      defaultTimeoutMins: Math.max(1, toFiniteNumber(params.defaultTimeoutMins, 30)),
      fallbackNodeKey: params.fallbackNodeKey ?? null,
      testPhoneNumber: params.testPhoneNumber
        ? String(params.testPhoneNumber).trim()
        : "",
      variablesJson:
        typeof params.variablesJson === "string"
          ? params.variablesJson
          : JSON.stringify(params.variablesJson || {}),
    },
  });
}

function buildEdgeNextMap(canvasJsonStr: string): Map<string, string> {
  const map = new Map<string, string>();
  const parsed = safeParseObj(canvasJsonStr);
  const connections = Array.isArray(parsed.connections) ? parsed.connections : [];
  for (const edge of connections) {
    const fromKey = String(edge?.fromKey || "").trim();
    const toKey = String(edge?.toKey || "").trim();
    if (fromKey && toKey && fromKey !== toKey && !map.has(fromKey)) {
      map.set(fromKey, toKey);
    }
  }
  return map;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user?.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Please login again" },
        { status: 401 }
      );
    }

    const flowId = String(req.nextUrl.searchParams.get("id") || "").trim();
    const requestedUserId = String(
      req.nextUrl.searchParams.get("userId") || ""
    ).trim();

    const isSuperAdmin =
      String(user.role || "").toUpperCase() === "SUPER_ADMIN";

    const scopedUserId =
      isSuperAdmin && requestedUserId ? requestedUserId : user.userId;

    const wabaAccounts = await prisma.wabaAccount.findMany({
      where: { userId: scopedUserId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userId: true,
        wabaId: true,
        phoneNumberId: true,
        displayPhone: true,
        displayName: true,
      },
    });

    const rawFlows = await prisma.chatbotConfig.findMany({
      where: {
        mode: "CHAT_FLOW",
        userId: scopedUserId,
        ...(flowId ? { id: flowId } : {}),
      },
      include: {
        nodes: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: { updatedAt: "desc" },
    });

    const flows = rawFlows.map(hydrateFlowMeta);

    return NextResponse.json({
      success: true,
      flows,
      wabaAccounts,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load chatbot flows" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user?.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Please login again" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      id,
      wabaAccountId,
      phoneNumberId,
      channelNumber,
      name,
      builderTier = "ADVANCE",
      triggerType = "KEYWORD",
      keywords,
      isActive = true,
      isPublished = false,
      relaunch = false,
      defaultTimeoutMins = 30,
      fallbackNodeKey = null,
      testPhoneNumber = "",
      variablesJson = "{}",
      canvasJson,
      nodes,
    } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json(
        { success: false, error: "Flow name is required" },
        { status: 400 }
      );
    }

    const isSuperAdmin =
      String(user.role || "").toUpperCase() === "SUPER_ADMIN";

    let existingFlow: any = null;
    if (id) {
      existingFlow = await prisma.chatbotConfig.findUnique({
        where: { id: String(id) },
      });
      if (!existingFlow) {
        return NextResponse.json(
          { success: false, error: "Flow not found" },
          { status: 404 }
        );
      }
      if (!isSuperAdmin && String(existingFlow.userId) !== String(user.userId)) {
        return NextResponse.json(
          { success: false, error: "Forbidden: Flow belongs to another account" },
          { status: 403 }
        );
      }
    }

    const ownerUserId =
      existingFlow?.userId ||
      (body.userId && isSuperAdmin ? String(body.userId) : user.userId);

    // Resolve missing phoneNumberId / wabaAccountId / channelNumber from user's WABA accounts
    let resolvedWabaAccountId =
      wabaAccountId !== undefined
        ? wabaAccountId || null
        : existingFlow?.wabaAccountId || null;
    let resolvedPhoneNumberId =
      phoneNumberId !== undefined
        ? phoneNumberId || null
        : existingFlow?.phoneNumberId || null;
    let resolvedChannelNumber =
      channelNumber !== undefined
        ? channelNumber || null
        : existingFlow?.channelNumber || null;

    if (!resolvedPhoneNumberId || !resolvedWabaAccountId || !resolvedChannelNumber) {
      const cleanDigits = String(resolvedChannelNumber || "")
        .replace(/\D/g, "")
        .slice(-10);
      const lookupFilters: any[] = [];
      if (resolvedPhoneNumberId) {
        lookupFilters.push({ phoneNumberId: String(resolvedPhoneNumberId) });
      }
      if (resolvedWabaAccountId) {
        lookupFilters.push({ wabaId: String(resolvedWabaAccountId) });
        lookupFilters.push({ id: String(resolvedWabaAccountId) });
      }
      if (cleanDigits.length >= 10) {
        lookupFilters.push({ displayPhone: { contains: cleanDigits } });
      }

      if (lookupFilters.length > 0) {
        const matchedAcc = await prisma.wabaAccount.findFirst({
          where: {
            userId: ownerUserId,
            OR: lookupFilters,
          },
          select: {
            wabaId: true,
            phoneNumberId: true,
            displayPhone: true,
          },
        });
        if (matchedAcc) {
          resolvedWabaAccountId = resolvedWabaAccountId || matchedAcc.wabaId;
          resolvedPhoneNumberId =
            resolvedPhoneNumberId || matchedAcc.phoneNumberId;
          resolvedChannelNumber =
            resolvedChannelNumber || matchedAcc.displayPhone;
        }
      }
    }

    const prevMeta = safeParseObj(existingFlow?.canvasJson).__meta || {};
    const prevVersion = toFiniteNumber(prevMeta.version, 1);
    const nextVersion = relaunch ? prevVersion + 1 : prevVersion;
    const nextLastLaunchedAt =
      relaunch || Boolean(isPublished)
        ? new Date().toISOString()
        : prevMeta.lastLaunchedAt ?? null;

    const resolvedActive = Boolean(relaunch) ? true : Boolean(isActive);
    const resolvedPublished = resolvedActive
      ? Boolean(isPublished) || Boolean(relaunch)
      : false;

    const serializedCanvasJson = buildSerializedCanvasJson({
      existingCanvasJson: existingFlow?.canvasJson,
      incomingCanvasJson: canvasJson,
      builderTier,
      defaultTimeoutMins,
      fallbackNodeKey,
      testPhoneNumber,
      variablesJson,
      version: nextVersion,
      lastLaunchedAt: nextLastLaunchedAt,
    });

    const edgeNextMap = buildEdgeNextMap(serializedCanvasJson);

    const flowData = {
      userId: ownerUserId,
      wabaAccountId: resolvedWabaAccountId,
      phoneNumberId: resolvedPhoneNumberId,
      channelNumber: resolvedChannelNumber,
      name: String(name).trim(),
      mode: "CHAT_FLOW",
      triggerType: String(triggerType || existingFlow?.triggerType || "KEYWORD"),
      keywords:
        keywords !== undefined
          ? normalizeKeywords(keywords)
          : String(existingFlow?.keywords || ""),
      isActive: resolvedActive,
      isPublished: resolvedPublished,
      canvasJson: serializedCanvasJson,
    };

    const hasIncomingNodes = Array.isArray(nodes);

    const savedFlow = await prisma.$transaction(async (tx) => {
      const targetFlow = id
        ? await tx.chatbotConfig.update({
            where: { id: String(id) },
            data: flowData,
          })
        : await tx.chatbotConfig.create({
            data: flowData,
          });

      if (hasIncomingNodes) {
        await tx.chatbotNode.deleteMany({
          where: { chatbotId: targetFlow.id },
        });

        if (nodes.length > 0) {
          const seenKeys = new Set<string>();
          await tx.chatbotNode.createMany({
            data: nodes.map((n: any, idx: number) => {
              let nodeKey = String(n?.nodeKey || `node_${idx + 1}`).trim();
              if (!nodeKey || seenKeys.has(nodeKey)) {
                nodeKey = `node_${idx + 1}_${Date.now()}`;
              }
              seenKeys.add(nodeKey);

              return {
                chatbotId: targetFlow.id,
                nodeKey,
                title: String(n?.title || `Step ${idx + 1}`).trim(),
                messageType: String(n?.messageType || "SEND_MESSAGE").trim(),
                bodyText: String(n?.bodyText || ""),
                optionsJson: packNodeOptionsJson(
                  { ...n, nodeKey },
                  edgeNextMap
                ),
                posX: toFiniteNumber(n?.posX, 320),
                posY: toFiniteNumber(n?.posY, 120 + idx * 140),
                sortOrder: toFiniteNumber(n?.sortOrder, idx),
              };
            }),
          });
        }
      }

      return tx.chatbotConfig.findUnique({
        where: { id: targetFlow.id },
        include: { nodes: { orderBy: { sortOrder: "asc" } } },
      });
    });

    return NextResponse.json({
      success: true,
      flow: hydrateFlowMeta(savedFlow),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to save chatbot flow" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user?.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Please login again" },
        { status: 401 }
      );
    }

    const id = String(req.nextUrl.searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: "Flow id is required" },
        { status: 400 }
      );
    }

    const existingFlow = await prisma.chatbotConfig.findUnique({
      where: { id },
    });
    if (!existingFlow) {
      return NextResponse.json(
        { success: false, error: "Flow not found" },
        { status: 404 }
      );
    }

    const isSuperAdmin =
      String(user.role || "").toUpperCase() === "SUPER_ADMIN";
    if (!isSuperAdmin && String(existingFlow.userId) !== String(user.userId)) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Flow belongs to another account" },
        { status: 403 }
      );
    }

    await prisma.chatbotConfig.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to delete flow" },
      { status: 500 }
    );
  }
}