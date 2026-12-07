import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  deleteDebt,
  updateDebt,
  updateDebtSchema,
} from "@/src/modules/debts/repository";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const body = updateDebtSchema.parse(await request.json());
    const d1 = await getD1();
    const debt = await updateDebt(d1, auth.session.user.id, id, body);
    return jsonOk({ debt });
  } catch (error) {
    return handleApiError(error, "PATCH /api/debts/[id]");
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
    await deleteDebt(d1, auth.session.user.id, id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error, "DELETE /api/debts/[id]");
  }
}
