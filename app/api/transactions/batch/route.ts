import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { batchSchema, saveTransactionsBatch } from "@/src/modules/transactions/batch";

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { transactions } = batchSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await saveTransactionsBatch(d1, auth.session.user.id, transactions);
    return jsonOk(result, result.alreadySaved ? 200 : 201);
  } catch (error) {
    return handleApiError(error, "POST /api/transactions/batch");
  }
}
