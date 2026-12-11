export interface GoogleSheetNodeConfig {
  spreadsheetId?: string;
  sheetName?: string;
  columnsCsv?: string;
  webhookUrl?: string;
  accessToken?: string;
}

function extractSpreadsheetId(input?: string): string {
  const raw = String(input || "").trim();
  if (!raw) return "";
  // Agar poora Google Sheets URL diya ho: https://docs.google.com/spreadsheets/d/<ID>/edit
  const match = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match?.[1] || raw;
}

export async function exportRowToGoogleSheet(params: {
  config: GoogleSheetNodeConfig;
  variables: Record<string, any>;
  customerPhone: string;
  customerName?: string;
  flowName?: string;
}) {
  const { config, variables, customerPhone, customerName, flowName } = params;

  const mergedData: Record<string, any> = {
    timestamp: new Date().toISOString(),
    flow_name: flowName || "",
    customer_phone: customerPhone,
    phone: customerPhone,
    customer_name: customerName || variables.profilename || "",
    name: variables.name || customerName || "",
    ...variables,
  };

  const columns = String(config.columnsCsv || "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  const orderedValues =
    columns.length > 0
      ? columns.map((col) => {
          const val = mergedData[col];
          return typeof val === "object" && val !== null
            ? JSON.stringify(val)
            : String(val ?? "");
        })
      : Object.values(mergedData).map((v) =>
          typeof v === "object" && v !== null ? JSON.stringify(v) : String(v ?? "")
        );

  const spreadsheetId = extractSpreadsheetId(config.spreadsheetId);
  const sheetName = String(config.sheetName || "Sheet1").trim() || "Sheet1";

  // Option A: Direct Google Sheets API v4 (agar accessToken + spreadsheetId available ho)
  if (config.accessToken && spreadsheetId) {
    const range = encodeURIComponent(`${sheetName}!A:Z`);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}:append?valueInputOption=USER_ENTERED`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        values: [orderedValues],
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        data?.error?.message || `Google Sheets API error (${res.status})`
      );
    }
    return { ok: true, mode: "GOOGLE_SHEETS_API", data };
  }

  // Option B: Apps Script / Webhook URL (sabse aasan & fast setup)
  if (config.webhookUrl) {
    const res = await fetch(config.webhookUrl.trim(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        spreadsheetId,
        sheetName,
        columns,
        values: orderedValues,
        row: Object.fromEntries(
          (columns.length > 0 ? columns : Object.keys(mergedData)).map((key, idx) => [
            key,
            orderedValues[idx] ?? "",
          ])
        ),
        variables: mergedData,
      }),
    });

    const text = await res.text().catch(() => "");
    if (!res.ok) {
      throw new Error(text || `Sheet webhook failed (${res.status})`);
    }
    return { ok: true, mode: "WEBHOOK", response: text };
  }

  throw new Error(
    "Google Sheet config incomplete: provide Spreadsheet ID + Google token or Apps Script Webhook URL."
  );
}