import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  buildClearSessionCookieHeader,
  parseCookieHeader,
  SESSION_COOKIE_NAME,
} from "@/src/modules/auth/cookie";
import { logoutAllSessions, logoutSession } from "@/src/modules/auth/service";

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;

    const d1 = await getD1();
    let allDevices = false;
    try {
      const payload = (await request.json()) as { allDevices?: boolean };
      allDevices = Boolean(payload?.allDevices);
    } catch {
      allDevices = false;
    }

    if (allDevices) {
      await logoutAllSessions(d1, auth.session.user.id);
    } else {
      const rawToken = parseCookieHeader(request.headers.get("cookie"), SESSION_COOKIE_NAME);
      if (rawToken) {
        await logoutSession(d1, rawToken);
      }
    }

    return jsonOk(
      { loggedOut: true },
      200,
      { "Set-Cookie": buildClearSessionCookieHeader(request.url) }
    );
  } catch (error) {
    return handleApiError(error, "POST /api/auth/logout");
  }
}
