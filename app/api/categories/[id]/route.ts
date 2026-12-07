import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { deleteCategory } from "@/src/modules/transactions/repository";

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
