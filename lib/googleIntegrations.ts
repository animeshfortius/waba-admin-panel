import { prisma } from "@/lib/prisma";

export async function getValidGoogleAccessToken(): Promise<{
  accessToken: string | null;
  email: string | null;
}> {
  try {
    const rec = await prisma.automationSessionState.findUnique({
      where: {
        phoneNumberId_customerPhone: {
          phoneNumberId: "GOOGLE_INTEGRATION_STORE",
          customerPhone: "GLOBAL_GOOGLE_OAUTH",
        },
      },
    });

    if (!rec?.contextJson) {
      return { accessToken: null, email: null };
    }

    const parsed = JSON.parse(rec.contextJson);
    const email = parsed.email || null;
    const isExpired =
      !parsed.accessToken ||
      (parsed.expiresAt && Number(parsed.expiresAt) - Date.now() < 60_000);

    if (!isExpired) {
      return { accessToken: parsed.accessToken, email };
    }

    if (
      parsed.refreshToken &&
      process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET
    ) {
      const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.GOOGLE_CLIENT_ID,
          client_secret: process.env.GOOGLE_CLIENT_SECRET,
          refresh_token: parsed.refreshToken,
          grant_type: "refresh_token",
        }),
      });
      const refreshData = await refreshRes.json();
      if (refreshRes.ok && refreshData.access_token) {
        const nextExpiresAt =
          Date.now() + Number(refreshData.expires_in || 3600) * 1000;
        await prisma.automationSessionState.update({
          where: { id: rec.id },
          data: {
            contextJson: JSON.stringify({
              ...parsed,
              accessToken: refreshData.access_token,
              expiresAt: nextExpiresAt,
              updatedAt: new Date().toISOString(),
            }),
            updatedAt: new Date(),
          },
        });
        return { accessToken: refreshData.access_token, email };
      }
    }

    return { accessToken: parsed.accessToken || null, email };
  } catch {
    return { accessToken: null, email: null };
  }
}

export function extractSpreadsheetId(input?: string | null): string {
  const raw = String(input || "").trim();
  if (!raw) return "";
  const match = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match?.[1] || raw;
}

export async function appendToGoogleSheetDirect(params: {
  spreadsheetId: string;
  sheetName: string;
  values: string[];
}) {
  const { accessToken } = await getValidGoogleAccessToken();
  if (!accessToken) {
    throw new Error("Google account not connected yet");
  }

  const cleanId = extractSpreadsheetId(params.spreadsheetId);
  if (!cleanId) {
    throw new Error("Spreadsheet ID or URL is missing");
  }

  const tab = encodeURIComponent(`${params.sheetName || "Sheet1"}!A:Z`);
  const endpoint = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    cleanId
  )}/values/${tab}:append?valueInputOption=USER_ENTERED`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      values: [params.values],
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data?.error?.message || `Google Sheets API failed (${res.status})`
    );
  }
  return data;
}