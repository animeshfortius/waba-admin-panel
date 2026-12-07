const FALLBACK_SYSTEM_USER_TOKEN =
  "EAAbSg1zzerYBTP1DA6lg1NqVNO8pei6UCA0llpsLWcI21pmuZBQwzfdR39DwyuUCuJNPeremZASpwCKIZCT2P2i8QQ190XNNh09iVu2b0K1PVPjsSzebMxaiYnxRpcZAfvdAYMGmj53DsyP3pZAzvMuEphdvNZC9KEyH4fM2naRTLlFVlhvd7MXdj7T1ngUYZAxvwZDZD";

export function resolveMetaToken(bodyToken?: unknown): string {
  const fromBody = String(bodyToken || "").trim();
  if (fromBody) return fromBody;

  const fromEnv = String(process.env.WHATSAPP_ACCESS_TOKEN || "").trim();
  if (fromEnv) return fromEnv;

  return FALLBACK_SYSTEM_USER_TOKEN;
}