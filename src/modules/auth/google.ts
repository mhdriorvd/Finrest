import { constantTimeEqual } from "@/src/lib/security/crypto";

export const GOOGLE_OAUTH_COOKIE_NAME = "finrest_google_oauth";
const OAUTH_COOKIE_MAX_AGE_SECONDS = 600;

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface GoogleOAuthStatePayload {
  state: string;
  codeVerifier: string;
  mode: "login" | "register";
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function stringToBase64Url(value: string): string {
  return bytesToBase64Url(new TextEncoder().encode(value));
}

function base64UrlToString(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function generateBase64UrlRandom(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export async function computePkceChallenge(codeVerifier: string): Promise<string> {
  const data = new TextEncoder().encode(codeVerifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToBase64Url(new Uint8Array(digest));
}

export function safeStringEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  return constantTimeEqual(enc.encode(a), enc.encode(b));
}

export function encodeOAuthStateCookie(payload: GoogleOAuthStatePayload): string {
  return stringToBase64Url(JSON.stringify(payload));
}

export function decodeOAuthStateCookie(raw: string | null): GoogleOAuthStatePayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(base64UrlToString(raw)) as Partial<GoogleOAuthStatePayload>;
    if (
      typeof parsed.state === "string" &&
      parsed.state.length >= 16 &&
      typeof parsed.codeVerifier === "string" &&
      parsed.codeVerifier.length >= 32 &&
      (parsed.mode === "login" || parsed.mode === "register")
    ) {
      return {
        state: parsed.state,
        codeVerifier: parsed.codeVerifier,
        mode: parsed.mode,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildOAuthStateCookieHeader(value: string, requestUrl: string): string {
  const isHttps = requestUrl.startsWith("https://");
  const parts = [
    `${GOOGLE_OAUTH_COOKIE_NAME}=${encodeURIComponent(value)}`,
    "Path=/api/auth/google",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${OAUTH_COOKIE_MAX_AGE_SECONDS}`,
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

export function buildClearOAuthStateCookieHeader(requestUrl: string): string {
  const isHttps = requestUrl.startsWith("https://");
  const parts = [
    `${GOOGLE_OAUTH_COOKIE_NAME}=`,
    "Path=/api/auth/google",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

async function readSecret(name: string): Promise<string | null> {
  try {
    const mod = await import("cloudflare:workers");
    const envRecord = mod.env as unknown as Record<string, unknown>;
    const val = envRecord?.[name];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  } catch {
    // Fallback to process.env outside Workers runtime (e.g. Vitest).
  }
  const procVal = process.env[name];
  return typeof procVal === "string" && procVal.trim().length > 0 ? procVal.trim() : null;
}

export async function getGoogleOAuthConfig(requestUrl: string): Promise<GoogleOAuthConfig | null> {
  const [clientId, clientSecret, redirectOverride] = await Promise.all([
    readSecret("GOOGLE_CLIENT_ID"),
    readSecret("GOOGLE_CLIENT_SECRET"),
    readSecret("GOOGLE_REDIRECT_URI"),
  ]);

  if (!clientId || !clientSecret) {
    return null;
  }

  const redirectUri = redirectOverride || new URL("/api/auth/google/callback", requestUrl).toString();
  return { clientId, clientSecret, redirectUri };
}
