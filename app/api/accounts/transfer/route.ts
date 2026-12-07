import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { transferBetweenAccounts, transferSchema } from "@/src/modules/accounts/repository";

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = transferSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await transferBetweenAccounts(d1, auth.session.user.id, body);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/accounts/transfer");
  }
}
