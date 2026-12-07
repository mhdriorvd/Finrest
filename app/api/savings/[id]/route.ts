import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  updateSavingsGoal,
  updateSavingsGoalSchema,
} from "@/src/modules/savings/repository";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const body = updateSavingsGoalSchema.parse(await request.json());
    const d1 = await getD1();
    const goal = await updateSavingsGoal(d1, auth.session.user.id, id, body);
    return jsonOk({ goal });
  } catch (error) {
    return handleApiError(error, "PATCH /api/savings/[id]");
  }
}
