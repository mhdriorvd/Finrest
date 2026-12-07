import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { updateProfileSchema } from "@/src/modules/auth/schema";
import { updateUserProfile } from "@/src/modules/auth/service";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    return jsonOk({ user: auth.session.user });
  } catch (error) {
    return handleApiError(error, "GET /api/auth/me");
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = updateProfileSchema.parse(await request.json());
    const d1 = await getD1();
    const user = await updateUserProfile(d1, auth.session.user.id, body);
    return jsonOk({ user });
  } catch (error) {
    return handleApiError(error, "PATCH /api/auth/me");
  }
}
