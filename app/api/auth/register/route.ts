import { getD1 } from "@/src/db";
import { handleApiError, jsonOk } from "@/src/lib/api/http";
import { verifySameOrigin } from "@/src/lib/security/csrf";
import { buildSessionCookieHeader } from "@/src/modules/auth/cookie";
import { registerSchema } from "@/src/modules/auth/schema";
import { registerUser } from "@/src/modules/auth/service";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return Response.json({ ok: false, error: "Origin tidak valid." }, { status: 403 });
    }
    const body = registerSchema.parse(await request.json());
    const d1 = await getD1();
    const res = await registerUser(d1, body, request.headers.get("user-agent") ?? "");
    return jsonOk(
      { user: res.user },
      201,
      { "Set-Cookie": buildSessionCookieHeader(res.sessionToken, res.expiresAt, request.url) }
    );
  } catch (error) {
    return handleApiError(error, "POST /api/auth/register");
  }
}
