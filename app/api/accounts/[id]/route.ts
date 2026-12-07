import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  deleteAccount,
  updateAccount,
  updateAccountSchema,
} from "@/src/modules/accounts/repository";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const body = updateAccountSchema.parse(await request.json());
    const d1 = await getD1();
    const account = await updateAccount(d1, auth.session.user.id, id, body);
    return jsonOk({ account });
  } catch (error) {
    return handleApiError(error, "PATCH /api/accounts/[id]");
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
    await deleteAccount(d1, auth.session.user.id, id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error, "DELETE /api/accounts/[id]");
  }
}
