import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { payDebtSchema, recordDebtPayment } from "@/src/modules/debts/repository";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const body = payDebtSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await recordDebtPayment(d1, auth.session.user.id, id, body);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/debts/[id]/pay");
  }
}
