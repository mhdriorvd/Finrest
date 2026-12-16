import {
  buildOAuthStateCookieHeader,
  computePkceChallenge,
  encodeOAuthStateCookie,
  generateBase64UrlRandom,
  getGoogleOAuthConfig,
} from "@/src/modules/auth/google";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") === "register" ? "register" : "login";
  const config = await getGoogleOAuthConfig(request.url);

  if (!config) {
    const fallbackUrl = new URL(`/${mode}?error=google_not_configured`, request.url);
    return Response.redirect(fallbackUrl.toString(), 302);
  }

  const state = generateBase64UrlRandom(24);
  const codeVerifier = generateBase64UrlRandom(48);
  const codeChallenge = await computePkceChallenge(codeVerifier);

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", config.clientId);
  authUrl.searchParams.set("redirect_uri", config.redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");
  authUrl.searchParams.set("prompt", "select_account");

  const encodedCookie = encodeOAuthStateCookie({ state, codeVerifier, mode });
  const headers = new Headers({
    Location: authUrl.toString(),
    "Cache-Control": "no-store",
  });
  headers.append("Set-Cookie", buildOAuthStateCookieHeader(encodedCookie, request.url));

  return new Response(null, { status: 302, headers });
}
