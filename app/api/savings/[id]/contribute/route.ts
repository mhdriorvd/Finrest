import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  contributeSavingsSchema,
  contributeToSavingsGoal,
} from "@/src/modules/savings/repository";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const body = contributeSavingsSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await contributeToSavingsGoal(d1, auth.session.user.id, id, body);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/savings/[id]/contribute");
  }
}
