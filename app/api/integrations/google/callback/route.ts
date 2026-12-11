import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const stateParam = searchParams.get("state") || "";
  const errorParam = searchParams.get("error");

  const appBaseUrl =
    process.env.NEXT_PUBLIC_APP_URL || "https://fortiuswaba.chickenkiller.com";

  if (errorParam || !code) {
    return NextResponse.redirect(
      `${appBaseUrl}/dashboard/automation/builder?googleConnected=0&error=${encodeURIComponent(
        errorParam || "missing_code"
      )}`
    );
  }

  let stateData: { service?: string; flowId?: string; nodeKey?: string } = {};
  try {
    stateData = JSON.parse(Buffer.from(stateParam, "base64url").toString("utf8"));
  } catch {
    stateData = {};
  }

  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ||
    `${appBaseUrl}/api/integrations/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new Error(tokenJson.error_description || "Token exchange failed");
    }

    let googleEmail = "";
    try {
      const userInfoRes = await fetch(
        "https://www.googleapis.com/oauth2/v2/userinfo",
        {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        }
      );
      if (userInfoRes.ok) {
        const info = await userInfoRes.json();
        googleEmail = info.email || "";
      }
    } catch {
      // ignore userinfo error
    }

    // Store tokens in a dedicated global config key inside AutomationSessionState if available
    await prisma.automationSessionState.upsert({
      where: {
        phoneNumberId_customerPhone: {
          phoneNumberId: "GOOGLE_INTEGRATION_STORE",
          customerPhone: "GLOBAL_GOOGLE_OAUTH",
        },
      },
      update: {
        contextJson: JSON.stringify({
          accessToken: tokenJson.access_token,
          refreshToken: tokenJson.refresh_token || null,
          expiresAt: Date.now() + Number(tokenJson.expires_in || 3600) * 1000,
          email: googleEmail,
          updatedAt: new Date().toISOString(),
        }),
        updatedAt: new Date(),
      },
      create: {
        phoneNumberId: "GOOGLE_INTEGRATION_STORE",
        customerPhone: "GLOBAL_GOOGLE_OAUTH",
        chatbotId: stateData.flowId || "global",
        currentNodeKey: stateData.nodeKey || null,
        contextJson: JSON.stringify({
          accessToken: tokenJson.access_token,
          refreshToken: tokenJson.refresh_token || null,
          expiresAt: Date.now() + Number(tokenJson.expires_in || 3600) * 1000,
          email: googleEmail,
          updatedAt: new Date().toISOString(),
        }),
      },
    });

    const returnUrl = new URL(`${appBaseUrl}/dashboard/automation/builder`);
    if (stateData.flowId) returnUrl.searchParams.set("flowId", stateData.flowId);
    if (stateData.nodeKey) returnUrl.searchParams.set("nodeKey", stateData.nodeKey);
    returnUrl.searchParams.set("googleConnected", "1");
    if (googleEmail) returnUrl.searchParams.set("googleEmail", googleEmail);

    return NextResponse.redirect(returnUrl.toString());
  } catch (err: any) {
    return NextResponse.redirect(
      `${appBaseUrl}/dashboard/automation/builder?googleConnected=0&error=${encodeURIComponent(
        err?.message || "oauth_failed"
      )}`
    );
  }
}