import { getD1 } from "@/src/db";
import { buildSessionCookieHeader, parseCookieHeader } from "@/src/modules/auth/cookie";
import {
  buildClearOAuthStateCookieHeader,
  decodeOAuthStateCookie,
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_COOKIE_NAME,
  safeStringEqual,
} from "@/src/modules/auth/google";
import { loginOrRegisterWithGoogle } from "@/src/modules/auth/service";

interface GoogleTokenResponse {
  access_token?: string;
  token_type?: string;
  error?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

function redirectWithClearCookie(requestUrl: string, path: string): Response {
  const target = new URL(path, requestUrl);
  const headers = new Headers({
    Location: target.toString(),
    "Cache-Control": "no-store",
  });
  headers.append("Set-Cookie", buildClearOAuthStateCookieHeader(requestUrl));
  return new Response(null, { status: 302, headers });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawStateCookie = parseCookieHeader(
    request.headers.get("cookie"),
    GOOGLE_OAUTH_COOKIE_NAME
  );
  const stored = decodeOAuthStateCookie(rawStateCookie);
  const mode = stored?.mode ?? "login";

  if (url.searchParams.get("error")) {
    return redirectWithClearCookie(request.url, `/${mode}?error=google_denied`);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  if (!stored || !code || !state || !safeStringEqual(state, stored.state)) {
    return redirectWithClearCookie(request.url, `/${mode}?error=google_state_invalid`);
  }

  const config = await getGoogleOAuthConfig(request.url);
  if (!config) {
    return redirectWithClearCookie(request.url, `/${mode}?error=google_not_configured`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: "authorization_code",
        code_verifier: stored.codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithClearCookie(request.url, `/${mode}?error=google_failed`);
    }

    const tokenJson = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenJson.access_token) {
      return redirectWithClearCookie(request.url, `/${mode}?error=google_failed`);
    }

    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!profileRes.ok) {
      return redirectWithClearCookie(request.url, `/${mode}?error=google_failed`);
    }

    const profile = (await profileRes.json()) as GoogleUserInfo;
    if (!profile.email || !profile.email_verified) {
      return redirectWithClearCookie(request.url, `/${mode}?error=google_unverified_email`);
    }

    const d1 = await getD1();
    const authRes = await loginOrRegisterWithGoogle(
      d1,
      {
        email: profile.email,
        displayName: profile.name || profile.email.split("@")[0] || "Finrest User",
        avatarUrl: profile.picture ?? null,
      },
      request.headers.get("user-agent") ?? ""
    );

    const dashboardUrl = new URL("/dashboard", request.url);
    const headers = new Headers({
      Location: dashboardUrl.toString(),
      "Cache-Control": "no-store",
    });
    headers.append("Set-Cookie", buildClearOAuthStateCookieHeader(request.url));
    headers.append(
      "Set-Cookie",
      buildSessionCookieHeader(authRes.sessionToken, authRes.expiresAt, request.url)
    );

    return new Response(null, { status: 302, headers });
  } catch (error) {
    console.error("[GET /api/auth/google/callback]", error);
    return redirectWithClearCookie(request.url, `/${mode}?error=google_failed`);
  }
}
