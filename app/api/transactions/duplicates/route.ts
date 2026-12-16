import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { duplicateCheckSchema, findDuplicateIds } from "@/src/modules/transactions/batch";

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = duplicateCheckSchema.parse(await request.json());
    const d1 = await getD1();
    return jsonOk({ duplicateIds: await findDuplicateIds(d1, auth.session.user.id, body) });
  } catch (error) {
    return handleApiError(error, "POST /api/transactions/duplicates");
  }
}
