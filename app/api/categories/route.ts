import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  createCategory,
  createCategorySchema,
  listCategories,
} from "@/src/modules/transactions/repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const d1 = await getD1();
    const categories = await listCategories(d1, auth.session.user.id);
    return jsonOk({ categories });
  } catch (error) {
    return handleApiError(error, "GET /api/categories");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = createCategorySchema.parse(await request.json());
    const d1 = await getD1();
    const category = await createCategory(d1, auth.session.user.id, body);
    return jsonOk({ category }, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/categories");
  }
}
