import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  createTransaction,
  createTransactionSchema,
  listTransactions,
  type TransactionType,
} from "@/src/modules/transactions/repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const url = new URL(request.url);
    const d1 = await getD1();
    const data = await listTransactions(d1, auth.session.user.id, {
      fromDate: url.searchParams.get("fromDate") || undefined,
      toDate: url.searchParams.get("toDate") || undefined,
      accountId: url.searchParams.get("accountId") || undefined,
      type: (url.searchParams.get("type") as TransactionType | null) || undefined,
      categoryId: url.searchParams.get("categoryId") || undefined,
      search: url.searchParams.get("search") || undefined,
      limit: url.searchParams.get("limit") ? Number(url.searchParams.get("limit")) : undefined,
    });
    return jsonOk(data);
  } catch (error) {
    return handleApiError(error, "GET /api/transactions");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = createTransactionSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await createTransaction(d1, auth.session.user.id, body);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/transactions");
  }
}
