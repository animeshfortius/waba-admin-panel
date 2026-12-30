import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/api-auth";
import { getTenantContext } from "@/lib/tenant-auth";
import { prisma } from "@/lib/prisma";

const META_GRAPH_VERSION = "v23.0";

type RecordMap = Record<string, unknown>;

type AuthContextShape = {
  userId: string;
  walletBalance?: string | number | null;
  phoneNumberId?: string;
  wabaId?: string;
  metaAccessToken?: string;
  isSuperAdmin?: boolean;
  role?: string;
  apiKey?: string;
};

function extractString(rec: RecordMap | null | undefined, keys: string[]): string {
  if (!rec) return "";
  for (const k of keys) {
    const v = rec[k];
    if (typeof v === "string" && v.trim().length > 0) {
      return v.trim();
    }
  }
  return "";
}

async function resolveSessionContext(): Promise<{
  ok: boolean;
  context?: AuthContextShape;
}> {
  const tenant = await getTenantContext().catch(() => null);
  if (!tenant?.userId) {
    return { ok: false };
  }

  let dbUser: RecordMap | null = null;
  if (tenant.userId !== "emergency-admin-id") {
    try {
      dbUser = (await prisma.user.findUnique({
        where: { id: tenant.userId },
      })) as unknown as RecordMap | null;
    } catch {
      dbUser = null;
    }
  }

  const apiKey = extractString(dbUser, ["apiKey", "token"]);
  const tenantAny = tenant as unknown as RecordMap;

  return {
    ok: true,
    context: {
      userId: tenant.userId,
      role: extractString(dbUser, ["role"]) || extractString(tenantAny, ["role"]),
      isSuperAdmin: Boolean(tenant.isSuperAdmin),
      walletBalance:
        (dbUser?.walletBalance as string | number | null | undefined) ??
        (tenantAny?.walletBalance as string | number | null | undefined) ??
        null,
      phoneNumberId:
        extractString(dbUser, ["phoneNumberId"]) ||
        extractString(tenantAny, ["phoneNumberId"]),
      wabaId:
        extractString(dbUser, ["wabaId"]) ||
        extractString(tenantAny, ["wabaId"]),
      metaAccessToken:
        extractString(dbUser, ["metaAccessToken", "accessToken"]) ||
        extractString(tenantAny, ["metaAccessToken", "accessToken"]),
      ...(apiKey ? { apiKey } : {}),
    },
  };
}

async function resolveAccountApiKey(
  request: NextRequest,
  authContext: AuthContextShape,
  userId: string
): Promise<string> {
  const fromContext = extractString(authContext as unknown as RecordMap, [
    "apiKey",
    "rawApiKey",
    "plainApiKey",
    "key",
    "token",
  ]);
  if (fromContext) return fromContext;

  if (userId && userId !== "emergency-admin-id") {
    try {
      const user = (await prisma.user.findUnique({
        where: { id: userId },
      })) as unknown as RecordMap | null;
      const fromUser = extractString(user, ["apiKey", "token"]);
      if (fromUser) return fromUser;
    } catch {
      // ignore
    }
  }

  const authHeader = request.headers.get("authorization") || "";
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (bearerMatch?.[1]?.trim()) {
    return bearerMatch[1].trim();
  }

  return "";
}

async function resolveOwnerUserIdFromApiKey(
  apiKey: string,
  fallbackUserId: string
): Promise<string> {
  const cleanKey = (apiKey || "").trim();
  if (!cleanKey) return fallbackUserId;

  const client = prisma as unknown as Record<
    string,
    { findFirst?: (args?: unknown) => Promise<RecordMap | null> } | undefined
  >;

  if (client.user?.findFirst) {
    try {
      const owner = await client.user.findFirst({
        where: { apiKey: cleanKey },
        select: { id: true },
      });
      const ownerId = extractString(owner, ["id"]);
      if (ownerId) return ownerId;
    } catch {
      // ignore if schema differs
    }
  }

  return fallbackUserId;
}

async function collectChannelsForUser(userId: string): Promise<RecordMap[]> {
  if (!userId || userId === "emergency-admin-id") {
    return [];
  }

  const client = prisma as unknown as Record<
    string,
    { findMany?: (args?: unknown) => Promise<RecordMap[]> } | undefined
  >;

  const candidateModels = [
    "channel",
    "whatsappChannel",
    "wabaAccount",
    "wabaConfig",
    "whatsAppAccount",
  ];

  const whereCandidates: RecordMap[] = [
    { userId },
    { ownerId: userId },
    { createdById: userId },
    { tenantId: userId },
  ];

  for (const modelName of candidateModels) {
    const model = client[modelName];
    if (!model?.findMany) continue;

    for (const where of whereCandidates) {
      try {
        const rows = await model.findMany({ where });
        if (Array.isArray(rows) && rows.length > 0) {
          return rows;
        }
      } catch {
        // try next where clause / model
      }
    }
  }

  return [];
}

function parseTemplateComponents(components: RecordMap[]) {
  let headerType: "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" = "NONE";
  let headerVariableCount = 0;
  let bodyText = "";
  let bodyVariableCount = 0;
  let hasDynamicUrlButton = false;
  let urlButtonIndex = 0;

  for (const comp of components) {
    const type = String(comp.type || "").toUpperCase();

    if (type === "HEADER") {
      const format = String(comp.format || "TEXT").toUpperCase();
      if (format === "IMAGE" || format === "VIDEO" || format === "DOCUMENT") {
        headerType = format;
        headerVariableCount = 1;
      } else if (format === "TEXT") {
        headerType = "TEXT";
        const hText = typeof comp.text === "string" ? comp.text : "";
        headerVariableCount = (hText.match(/\{\{\d+\}\}/g) || []).length;
      }
    } else if (type === "BODY") {
      bodyText = typeof comp.text === "string" ? comp.text : "";
      bodyVariableCount = (bodyText.match(/\{\{\d+\}\}/g) || []).length;
    } else if (type === "BUTTONS" && Array.isArray(comp.buttons)) {
      (comp.buttons as RecordMap[]).forEach((btn, idx) => {
        const btnType = String(btn.type || "").toUpperCase();
        const urlStr = typeof btn.url === "string" ? btn.url : "";
        if (btnType === "URL" && /\{\{\d+\}\}/.test(urlStr)) {
          hasDynamicUrlButton = true;
          urlButtonIndex = idx;
        }
      });
    }
  }

  return {
    headerType,
    headerVariableCount,
    bodyText,
    bodyVariableCount,
    hasDynamicUrlButton,
    urlButtonIndex,
  };
}

export async function GET(request: NextRequest) {
  let authContext: AuthContextShape | null = null;

  const sessionAuth = await resolveSessionContext();
  if (sessionAuth.ok && sessionAuth.context) {
    authContext = sessionAuth.context;
  }

  let bearerError = "Unauthorized";
  let bearerStatus = 401;

  if (!authContext) {
    const bearerAuth = await authenticateApiRequest(request);
    if (bearerAuth.ok) {
      authContext = bearerAuth.context as AuthContextShape;
    } else {
      bearerError = bearerAuth.error || "Unauthorized";
      bearerStatus = bearerAuth.status || 401;
    }
  }

  if (!authContext) {
    return NextResponse.json(
      { success: false, error: bearerError },
      { status: bearerStatus }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const requestedWabaId = (searchParams.get("wabaId") || "").trim();

    const accountApiKey = await resolveAccountApiKey(
      request,
      authContext,
      authContext.userId
    );
    const scopedUserId = await resolveOwnerUserIdFromApiKey(
      accountApiKey,
      authContext.userId
    );

    const rows = await collectChannelsForUser(scopedUserId);

    const channels = rows.map((row, index) => {
      const phoneNumberId =
        extractString(row, [
          "phoneNumberId",
          "phone_number_id",
          "phoneId",
        ]) ||
        (scopedUserId === authContext.userId
          ? authContext.phoneNumberId || ""
          : "");

      const wabaId =
        extractString(row, [
          "wabaId",
          "waba_id",
          "businessAccountId",
          "whatsappBusinessAccountId",
        ]) ||
        (scopedUserId === authContext.userId ? authContext.wabaId || "" : "");

      const displayName = extractString(row, [
        "displayName",
        "display_name",
        "verifiedName",
        "verified_name",
        "channelName",
        "name",
        "title",
        "label",
      ]);

      const phoneNumber = extractString(row, [
        "displayPhoneNumber",
        "display_phone_number",
        "phoneNumber",
        "phone_number",
        "phone",
        "mobile",
      ]);

      const accessToken =
        extractString(row, [
          "accessToken",
          "access_token",
          "metaAccessToken",
          "whatsappToken",
          "wabaToken",
          "token",
        ]) ||
        (scopedUserId === authContext.userId
          ? authContext.metaAccessToken || ""
          : "");

      const primaryTitle =
        displayName && phoneNumber
          ? `${displayName} (${phoneNumber})`
          : displayName ||
            phoneNumber ||
            phoneNumberId ||
            `Channel ${index + 1}`;

      const label = wabaId
        ? `${primaryTitle} — WABA: ${wabaId}`
        : primaryTitle;

      return {
        id: extractString(row, ["id"]) || `channel-${index + 1}`,
        label,
        displayName,
        phoneNumber,
        phoneNumberId,
        wabaId,
        accessToken,
        hasToken: Boolean(accessToken),
      };
    });

    if (
      channels.length === 0 &&
      scopedUserId !== "emergency-admin-id" &&
      (authContext.phoneNumberId || authContext.wabaId)
    ) {
      channels.push({
        id: "default-context",
        label: authContext.wabaId
          ? `${authContext.phoneNumberId || "Default"} — WABA: ${authContext.wabaId}`
          : authContext.phoneNumberId || "Default Channel",
        displayName: "",
        phoneNumber: "",
        phoneNumberId: authContext.phoneNumberId || "",
        wabaId: authContext.wabaId || "",
        accessToken: authContext.metaAccessToken || "",
        hasToken: Boolean(authContext.metaAccessToken),
      });
    }

    const activeWabaId =
      requestedWabaId ||
      channels[0]?.wabaId ||
      (scopedUserId === authContext.userId ? authContext.wabaId || "" : "");

    const matchedChannel = channels.find((c) => c.wabaId === activeWabaId);
    const activeToken =
      matchedChannel?.accessToken ||
      (scopedUserId === authContext.userId
        ? authContext.metaAccessToken || ""
        : "");

    let templates: Array<{
      id: string;
      name: string;
      language: string;
      status: string;
      category: string;
      headerType: "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT";
      headerVariableCount: number;
      bodyText: string;
      variableCount: number;
      hasDynamicUrlButton: boolean;
      urlButtonIndex: number;
    }> = [];

    let templateFetchError: string | null = null;

    if (!activeToken) {
      templateFetchError = "Meta access token not found for this channel/user.";
    } else if (!activeWabaId) {
      templateFetchError = "WABA ID not found for this channel/user.";
    } else {
      const cleanWabaId = activeWabaId.replace(/^WABA_/i, "").trim();
      const metaRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
          cleanWabaId
        )}/message_templates?limit=100`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${activeToken}`,
          },
          cache: "no-store",
        }
      );

      const metaJson = await metaRes.json().catch(() => ({}));
      if (metaRes.ok && Array.isArray(metaJson?.data)) {
        templates = metaJson.data.map((tpl: RecordMap) => {
          const components = Array.isArray(tpl.components)
            ? (tpl.components as RecordMap[])
            : [];
          const parsed = parseTemplateComponents(components);

          return {
            id: String(tpl.id || tpl.name || ""),
            name: String(tpl.name || ""),
            language: String(tpl.language || "en_US"),
            status: String(tpl.status || ""),
            category: String(tpl.category || ""),
            headerType: parsed.headerType,
            headerVariableCount: parsed.headerVariableCount,
            bodyText: parsed.bodyText,
            variableCount: parsed.bodyVariableCount,
            hasDynamicUrlButton: parsed.hasDynamicUrlButton,
            urlButtonIndex: parsed.urlButtonIndex,
          };
        });
      } else {
        templateFetchError =
          metaJson?.error?.message ||
          `Meta Graph API returned status ${metaRes.status} while fetching templates.`;
      }
    }

    const safeChannels = channels.map(({ accessToken: _omit, ...rest }) => rest);

    return NextResponse.json(
      {
        success: true,
        userId: scopedUserId,
        walletBalance: authContext.walletBalance ?? null,
        ...(accountApiKey ? { apiKey: accountApiKey } : {}),
        defaultVersion: META_GRAPH_VERSION,
        defaultPhoneNumberId:
          matchedChannel?.phoneNumberId ||
          channels[0]?.phoneNumberId ||
          (scopedUserId === authContext.userId
            ? authContext.phoneNumberId || ""
            : ""),
        defaultWabaId: activeWabaId,
        channels: safeChannels,
        templates,
        templateFetchError,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to load user context",
      },
      { status: 500 }
    );
  }
}