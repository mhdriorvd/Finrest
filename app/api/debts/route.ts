import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  createDebt,
  createDebtSchema,
  listDebts,
} from "@/src/modules/debts/repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const d1 = await getD1();
    const debts = await listDebts(d1, auth.session.user.id);
    return jsonOk({ debts });
  } catch (error) {
    return handleApiError(error, "GET /api/debts");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = createDebtSchema.parse(await request.json());
    const d1 = await getD1();
    const debt = await createDebt(d1, auth.session.user.id, body);
    return jsonOk({ debt }, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/debts");
  }
}
