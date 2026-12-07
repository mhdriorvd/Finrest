import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { changePasswordSchema } from "@/src/modules/auth/schema";
import { changeUserPassword } from "@/src/modules/auth/service";

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = changePasswordSchema.parse(await request.json());
    const d1 = await getD1();
    await changeUserPassword(d1, auth.session.user.id, auth.session.sessionId, body);
    return jsonOk({ updated: true });
  } catch (error) {
    return handleApiError(error, "POST /api/auth/password");
  }
}
