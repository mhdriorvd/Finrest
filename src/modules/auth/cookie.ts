import { getD1 } from "@/src/db";
import { getSessionContext, type SessionContext } from "./service";

export const SESSION_COOKIE_NAME = "finrest_session";

export function parseCookieHeader(headerValue: string | null, name: string): string | null {
  if (!headerValue) return null;
  const pairs = headerValue.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookieHeader(
  token: string,
  expiresAtIso: string,
  requestUrl?: string
): string {
  const isHttps = requestUrl ? requestUrl.startsWith("https://") : false;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Expires=${new Date(expiresAtIso).toUTCString()}`,
  ];
  if (isHttps) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function buildClearSessionCookieHeader(requestUrl?: string): string {
  const isHttps = requestUrl ? requestUrl.startsWith("https://") : false;
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isHttps) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export async function getSessionFromRequest(request: Request): Promise<SessionContext | null> {
  const rawToken = parseCookieHeader(request.headers.get("cookie"), SESSION_COOKIE_NAME);
  if (!rawToken) return null;
  const d1 = await getD1();
  return getSessionContext(d1, rawToken);
}

export async function getServerSession(): Promise<SessionContext | null> {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  const rawToken = store.get(SESSION_COOKIE_NAME)?.value ?? null;
  if (!rawToken) return null;
  const d1 = await getD1();
  return getSessionContext(d1, rawToken);
}
