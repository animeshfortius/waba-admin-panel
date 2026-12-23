function sanitizeToken(raw: unknown): string {
  const cleaned = String(raw || "")
    .replace(/^Bearer\s+/i, "")
    .replace(/["']/g, "")
    .trim();

  if (!cleaned) return "";
  const lower = cleaned.toLowerCase();
  if (
    lower.startsWith("mock_token") ||
    lower.includes("your_token") ||
    lower.includes("placeholder")
  ) {
    return "";
  }
  return cleaned;
}

export function resolveMetaToken(...candidates: unknown[]): string {
  for (const candidate of candidates) {
    const valid = sanitizeToken(candidate);
    if (valid) return valid;
  }

  return (
    sanitizeToken(process.env.WHATSAPP_ACCESS_TOKEN) ||
    sanitizeToken(process.env.WHATSAPP_SYSTEM_USER_TOKEN) ||
    sanitizeToken(process.env.META_SYSTEM_USER_TOKEN) ||
    ""
  );
}