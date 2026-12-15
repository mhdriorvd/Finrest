import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  deleteCategory,
  updateCategory,
  updateCategorySchema,
} from "@/src/modules/transactions/repository";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const body = updateCategorySchema.parse(await request.json());
    const d1 = await getD1();
    const category = await updateCategory(d1, auth.session.user.id, id, body);
    return jsonOk({ category });
  } catch (error) {
    return handleApiError(error, "PATCH /api/categories/[id]");
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const d1 = await getD1();
    await deleteCategory(d1, auth.session.user.id, id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error, "DELETE /api/categories/[id]");
  }
}
