import { NextRequest, NextResponse } from "next/server";

interface OAuthState {
  nonce?: string;
  returnTo?: string;
  wabaId?: string;
  isPopup?: boolean;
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

  const finish = (
    status: "connected" | "error",
    message?: string,
    catalogCount = 0,
    extraCookie?: string
  ) => {
    if (state.isPopup) {
      const payload = JSON.stringify({
        type: "META_CATALOG_OAUTH_DONE",
        status,
        message: message || "",
        catalogCount,
      });
      const html = `<!doctype html><html><body><script>
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage(${payload}, window.location.origin);
          }
        } catch (e) {}
        window.close();
      </script><p>Completing Facebook connection...</p></body></html>`;

      const res = new NextResponse(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
      res.cookies.delete("meta_catalog_oauth_state");
      if (extraCookie) {
        res.cookies.set("meta_discovered_catalogs", extraCookie, {
          httpOnly: true,
          sameSite: "lax",
          secure: url.protocol === "https:",
          path: "/",
          maxAge: 60 * 10,
        });
      }
      return res;
    }

    const target = new URL(fallbackPath, url.origin);
    target.searchParams.set("fb_catalog", status);
    if (message) target.searchParams.set("fb_msg", message.slice(0, 180));
    const res = NextResponse.redirect(target.toString());
    res.cookies.delete("meta_catalog_oauth_state");
    return res;
  };

  const oauthError =
    url.searchParams.get("error_description") || url.searchParams.get("error");
  if (oauthError) {
    return finish("error", oauthError);
  }

  if (!cookieState || !queryState || cookieState !== queryState) {
    return finish("error", "Invalid OAuth state.");
  }

  const code = url.searchParams.get("code");
  if (!code) {
    return finish("error", "Missing OAuth authorization code.");
  }

  const appId =
    process.env.META_APP_ID ||
    process.env.NEXT_PUBLIC_META_APP_ID ||
    process.env.FACEBOOK_APP_ID ||
    "";
  const appSecret =
    process.env.META_APP_SECRET || process.env.FACEBOOK_APP_SECRET || "";

  if (!appId || !appSecret) {
    return finish("error", "Meta app credentials missing on server.");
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
      return finish(
        "error",
        tokenData?.error?.message || "Failed to exchange OAuth code."
      );
    }

    const userAccessToken = String(tokenData.access_token);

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

    const encodedCatalogs = Buffer.from(
      JSON.stringify(discoveredCatalogs.slice(0, 25))
    ).toString("base64url");

    return finish("connected", undefined, discoveredCatalogs.length, encodedCatalogs);
  } catch (err: any) {
    return finish("error", err?.message || "OAuth callback failed.");
  }
}