import { getD1 } from "@/src/db";
import { handleApiError, jsonOk } from "@/src/lib/api/http";
import { verifySameOrigin } from "@/src/lib/security/csrf";
import { buildSessionCookieHeader } from "@/src/modules/auth/cookie";
import { loginSchema } from "@/src/modules/auth/schema";
import { loginUser } from "@/src/modules/auth/service";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return Response.json({ ok: false, error: "Origin tidak valid." }, { status: 403 });
    }
    const body = loginSchema.parse(await request.json());
    const d1 = await getD1();
    const res = await loginUser(d1, body, request.headers.get("user-agent") ?? "");
    return jsonOk(
      { user: res.user },
      200,
      { "Set-Cookie": buildSessionCookieHeader(res.sessionToken, res.expiresAt, request.url) }
    );
  } catch (error) {
    return handleApiError(error, "POST /api/auth/login");
  }
}
