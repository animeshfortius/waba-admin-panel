import { NextRequest, NextResponse } from "next/server";

interface OAuthState {
  nonce?: string;
  returnTo?: string;
  wabaId?: string;
  isPopup?: boolean;
}

interface DiscoveredBusiness {
  id: string;
  name: string;
}

interface DiscoveredCatalog {
  id: string;
  name: string;
  vertical?: string;
  businessId: string;
  businessName: string;
}

function parseState(raw: string | null): OAuthState {
  if (!raw) return {};
  try {
    return JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    return {};
  }
}

function isHttpsRequest(req: NextRequest): boolean {
  const xfProto = req.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    ?.toLowerCase();
  if (xfProto) return xfProto === "https";
  return req.nextUrl.protocol === "https:";
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const secureCookie = isHttpsRequest(req);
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
    payloadMeta?: {
      catalogCount?: number;
      businessCount?: number;
      discoveredPayload?: string;
      userAccessToken?: string;
    }
  ) => {
    if (state.isPopup) {
      const payload = JSON.stringify({
        type: "META_CATALOG_OAUTH_DONE",
        status,
        message: message || "",
        catalogCount: payloadMeta?.catalogCount ?? 0,
        businessCount: payloadMeta?.businessCount ?? 0,
        requiresSelection: status === "connected",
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

      if (payloadMeta?.discoveredPayload) {
        res.cookies.set("meta_discovered_catalogs", payloadMeta.discoveredPayload, {
          httpOnly: true,
          sameSite: "lax",
          secure: secureCookie,
          path: "/",
          maxAge: 60 * 15,
        });
      }

      if (payloadMeta?.userAccessToken) {
        res.cookies.set("meta_catalog_oauth_token", payloadMeta.userAccessToken, {
          httpOnly: true,
          sameSite: "lax",
          secure: secureCookie,
          path: "/",
          maxAge: 60 * 15,
        });
      }

      return res;
    }

    const target = new URL(fallbackPath, url.origin);
    target.searchParams.set("fb_catalog", status);
    target.searchParams.set("pick_catalog", status === "connected" ? "1" : "0");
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
    process.env.META_CATALOG_OAUTH_REDIRECT_URI?.trim() ||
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
    const businessesMap = new Map<string, DiscoveredBusiness>();
    const catalogsMap = new Map<string, DiscoveredCatalog>();

    const addBusinessAndCatalogs = (biz: any) => {
      if (!biz?.id) return;
      const businessId = String(biz.id);
      const businessName = String(biz.name || `Business ${biz.id}`);
      businessesMap.set(businessId, { id: businessId, name: businessName });

      const combined = [
        ...(Array.isArray(biz?.owned_product_catalogs?.data)
          ? biz.owned_product_catalogs.data
          : []),
        ...(Array.isArray(biz?.client_product_catalogs?.data)
          ? biz.client_product_catalogs.data
          : []),
      ];

      for (const cat of combined) {
        if (!cat?.id) continue;
        const catId = String(cat.id);
        catalogsMap.set(catId, {
          id: catId,
          name: String(cat.name || `Catalog ${cat.id}`),
          vertical: cat.vertical ? String(cat.vertical) : undefined,
          businessId,
          businessName,
        });
      }
    };

    // 1) Primary: me/businesses
    const bizUrl = new URL("https://graph.facebook.com/v21.0/me/businesses");
    bizUrl.searchParams.set(
      "fields",
      "id,name,owned_product_catalogs{id,name,vertical},client_product_catalogs{id,name,vertical}"
    );
    bizUrl.searchParams.set("access_token", userAccessToken);

    const bizRes = await fetch(bizUrl.toString(), { cache: "no-store" });
    const bizData = await bizRes.json();

    if (Array.isArray(bizData?.data)) {
      for (const biz of bizData.data) {
        addBusinessAndCatalogs(biz);
      }
    }

    // 2) Fallback: granular_scopes via debug_token
    const appAccessToken = `${appId}|${appSecret}`;
    const debugUrl = new URL("https://graph.facebook.com/v21.0/debug_token");
    debugUrl.searchParams.set("input_token", userAccessToken);
    debugUrl.searchParams.set("access_token", appAccessToken);

    const debugRes = await fetch(debugUrl.toString(), { cache: "no-store" });
    const debugData = await debugRes.json();
    const granularScopes: any[] = Array.isArray(debugData?.data?.granular_scopes)
      ? debugData.data.granular_scopes
      : [];

    const grantedBizIds = new Set<string>();
    const grantedCatIds = new Set<string>();

    for (const gs of granularScopes) {
      const targets: string[] = Array.isArray(gs?.target_ids) ? gs.target_ids : [];
      if (gs?.scope === "business_management") {
        targets.forEach((id) => grantedBizIds.add(String(id)));
      }
      if (gs?.scope === "catalog_management") {
        targets.forEach((id) => grantedCatIds.add(String(id)));
      }
    }

    for (const bizId of grantedBizIds) {
      if (businessesMap.has(bizId)) continue;
      const singleBizUrl = new URL(`https://graph.facebook.com/v21.0/${bizId}`);
      singleBizUrl.searchParams.set(
        "fields",
        "id,name,owned_product_catalogs{id,name,vertical},client_product_catalogs{id,name,vertical}"
      );
      singleBizUrl.searchParams.set("access_token", userAccessToken);
      const r = await fetch(singleBizUrl.toString(), { cache: "no-store" });
      const d = await r.json();
      if (r.ok && d?.id) addBusinessAndCatalogs(d);
    }

    for (const catId of grantedCatIds) {
      if (catalogsMap.has(catId)) continue;
      const singleCatUrl = new URL(`https://graph.facebook.com/v21.0/${catId}`);
      singleCatUrl.searchParams.set("fields", "id,name,vertical,business{id,name}");
      singleCatUrl.searchParams.set("access_token", userAccessToken);
      const r = await fetch(singleCatUrl.toString(), { cache: "no-store" });
      const d = await r.json();
      if (r.ok && d?.id) {
        const bId = String(d?.business?.id || "direct_catalog");
        const bName = String(d?.business?.name || "Connected Catalogs");
        if (!businessesMap.has(bId)) {
          businessesMap.set(bId, { id: bId, name: bName });
        }
        catalogsMap.set(String(d.id), {
          id: String(d.id),
          name: String(d.name || `Catalog ${d.id}`),
          vertical: d.vertical ? String(d.vertical) : undefined,
          businessId: bId,
          businessName: bName,
        });
      }
    }

    const businesses = Array.from(businessesMap.values());
    const catalogs = Array.from(catalogsMap.values());

    if (businesses.length === 0 && bizData?.error?.message) {
      return finish("error", `Meta API: ${bizData.error.message}`);
    }

    const discoveredPayload = Buffer.from(
      JSON.stringify({
        businesses: businesses.slice(0, 30),
        catalogs: catalogs.slice(0, 60),
      })
    ).toString("base64url");

    return finish("connected", undefined, {
      catalogCount: catalogs.length,
      businessCount: businesses.length,
      discoveredPayload,
      userAccessToken,
    });
  } catch (err: any) {
    return finish("error", err?.message || "OAuth callback failed.");
  }
}