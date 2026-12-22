import { NextRequest, NextResponse } from "next/server";

interface OAuthState {
  nonce?: string;
  returnTo?: string;
  wabaId?: string;
}

function parseState(raw: string | null): OAuthState {
  if (!raw) return {};
  try {
    return JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    return {};
  }
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const cookieState = req.cookies.get("meta_catalog_oauth_state")?.value || null;
  const queryState = url.searchParams.get("state");
  const state = parseState(queryState || cookieState);

  const fallbackPath =
    state.returnTo && state.returnTo.startsWith("/")
      ? state.returnTo
      : "/dashboard/commerce/catalogs";

  const redirectWithStatus = (status: "connected" | "error", message?: string) => {
    const target = new URL(fallbackPath, url.origin);
    target.searchParams.set("fb_catalog", status);
    if (message) target.searchParams.set("fb_msg", message.slice(0, 180));
    const res = NextResponse.redirect(target.toString());
    res.cookies.delete("meta_catalog_oauth_state");
    return res;
  };

  const oauthError = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (oauthError) {
    return redirectWithStatus("error", oauthError);
  }

  if (!cookieState || !queryState || cookieState !== queryState) {
    return redirectWithStatus("error", "Invalid OAuth state.");
  }

  const code = url.searchParams.get("code");
  if (!code) {
    return redirectWithStatus("error", "Missing OAuth authorization code.");
  }

  const appId =
    process.env.META_APP_ID ||
    process.env.NEXT_PUBLIC_META_APP_ID ||
    process.env.FACEBOOK_APP_ID ||
    "";
  const appSecret =
    process.env.META_APP_SECRET || process.env.FACEBOOK_APP_SECRET || "";

  if (!appId || !appSecret) {
    return redirectWithStatus("error", "Meta app credentials missing on server.");
  }

  const redirectUri =
    process.env.META_CATALOG_OAUTH_REDIRECT_URI ||
    `${url.origin}/api/auth/meta/catalog/callback`;

  try {
    const tokenUrl = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", appId);
    tokenUrl.searchParams.set("client_secret", appSecret);
    tokenUrl.searchParams.set("redirect_uri", redirectUri);
    tokenUrl.searchParams.set("code", code);

    const tokenRes = await fetch(tokenUrl.toString(), { cache: "no-store" });
    const tokenData = await tokenRes.json();

    if (!tokenRes.ok || !tokenData?.access_token) {
      return redirectWithStatus(
        "error",
        tokenData?.error?.message || "Failed to exchange OAuth code."
      );
    }

    const userAccessToken = String(tokenData.access_token);

    // Fetch businesses & owned product catalogs from Meta Graph API
    const bizRes = await fetch(
      `https://graph.facebook.com/v21.0/me/businesses?fields=id,name,owned_product_catalogs{id,name,vertical}&access_token=${encodeURIComponent(
        userAccessToken
      )}`,
      { cache: "no-store" }
    );
    const bizData = await bizRes.json();

    const discoveredCatalogs: Array<{
      id: string;
      name: string;
      vertical?: string;
      businessId: string;
    }> = [];

    if (Array.isArray(bizData?.data)) {
      for (const biz of bizData.data) {
        const cats = biz?.owned_product_catalogs?.data;
        if (Array.isArray(cats)) {
          for (const cat of cats) {
            discoveredCatalogs.push({
              id: String(cat.id),
              name: String(cat.name || `Catalog ${cat.id}`),
              vertical: cat.vertical ? String(cat.vertical) : undefined,
              businessId: String(biz.id),
            });
          }
        }
      }
    }

    // Optional: apni DB/session helper se WABA token/catalog link karna ho to yahan
    // prisma.wabaAccount / catalog record upsert karein (encrypted token store karein).
    // discoveredCatalogs aur state.wabaId yahan available hain.

    const target = new URL(fallbackPath, url.origin);
    target.searchParams.set("fb_catalog", "connected");
    target.searchParams.set("catalog_count", String(discoveredCatalogs.length));

    const res = NextResponse.redirect(target.toString());
    res.cookies.delete("meta_catalog_oauth_state");

    // Short-lived httpOnly cookie for UI catalog picker if needed
    res.cookies.set(
      "meta_discovered_catalogs",
      Buffer.from(JSON.stringify(discoveredCatalogs.slice(0, 25))).toString("base64url"),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: url.protocol === "https:",
        path: "/",
        maxAge: 60 * 10,
      }
    );

    return res;
  } catch (err: any) {
    return redirectWithStatus("error", err?.message || "OAuth callback failed.");
  }
}