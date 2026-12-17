import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { listTopCategoryIds } from "@/src/modules/transactions/repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const d1 = await getD1();
    const categoryIds = await listTopCategoryIds(d1, auth.session.user.id);
    return jsonOk({ categoryIds });
  } catch (error) {
    return handleApiError(error, "GET /api/categories/top");
  }
}
