import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  deleteRecurringRule,
  updateRecurringRule,
  updateRecurringSchema,
} from "@/src/modules/recurring/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const body = updateRecurringSchema.parse(await request.json());
    const d1 = await getD1();
    await updateRecurringRule(d1, auth.session.user.id, id, body);
    return jsonOk({ updated: true });
  } catch (error) {
    return handleApiError(error, "PATCH /api/recurring/[id]");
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
    await deleteRecurringRule(d1, auth.session.user.id, id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error, "DELETE /api/recurring/[id]");
  }
}
