import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

function getPublicOrigin(req: NextRequest): { origin: string; isHttps: boolean } {
  const forwardedProto = req.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    ?.toLowerCase();
  const forwardedHost = req.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();

  const host =
    forwardedHost || req.headers.get("host")?.trim() || req.nextUrl.host;
  const proto =
    forwardedProto ||
    (req.nextUrl.protocol ? req.nextUrl.protocol.replace(":", "") : "https");

  return {
    origin: `${proto}://${host}`,
    isHttps: proto === "https",
  };
}

export async function GET(req: NextRequest) {
  const appId =
    process.env.META_APP_ID ||
    process.env.NEXT_PUBLIC_META_APP_ID ||
    process.env.FACEBOOK_APP_ID ||
    "";

  if (!appId) {
    return NextResponse.json(
      { success: false, error: "META_APP_ID is not configured." },
      { status: 500 }
    );
  }

  // Only use a dedicated catalog config ID (never fall back to WhatsApp Embedded Signup config)
  const configId = process.env.META_CATALOG_CONFIG_ID?.trim() || "";

  const { origin, isHttps } = getPublicOrigin(req);
  const redirectUri =
    process.env.META_CATALOG_OAUTH_REDIRECT_URI?.trim() ||
    `${origin}/api/auth/meta/catalog/callback`;

  const rawReturnTo =
    req.nextUrl.searchParams.get("returnTo") || "/dashboard/commerce/catalogs";
  const returnTo = rawReturnTo.startsWith("/")
    ? rawReturnTo
    : "/dashboard/commerce/catalogs";
  const wabaId = (req.nextUrl.searchParams.get("wabaId") || "").trim();
  const isPopup = req.nextUrl.searchParams.get("popup") === "1";

  const nonce = crypto.randomBytes(16).toString("hex");
  const statePayload = Buffer.from(
    JSON.stringify({ nonce, returnTo, wabaId, isPopup }),
    "utf8"
  ).toString("base64url");

  const scopes = ["catalog_management", "business_management"].join(",");

  const authUrl = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  authUrl.searchParams.set("client_id", appId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("state", statePayload);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("display", "popup");
  authUrl.searchParams.set("scope", scopes);

  if (configId) {
    authUrl.searchParams.set("config_id", configId);
    authUrl.searchParams.set("override_default_response_type", "true");
  }

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set("meta_catalog_oauth_state", statePayload, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 10,
  });

  return res;
}