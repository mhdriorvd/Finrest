import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { resetUserData } from "@/src/modules/portability/service";

/** Empties the signed-in user's money records. The page takes a backup first, for Undo. */
export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const d1 = await getD1();
    await resetUserData(d1, auth.session.user.id);
    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error, "POST /api/portability/reset");
  }
}
