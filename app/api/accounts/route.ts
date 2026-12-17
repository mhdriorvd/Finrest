import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  createAccount,
  createAccountSchema,
  listAccounts,
  listUnusedAccountIds,
} from "@/src/modules/accounts/repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const url = new URL(request.url);
    const includeArchived = url.searchParams.get("includeArchived") === "true";
    const d1 = await getD1();
    const userId = auth.session.user.id;
    const [accounts, unusedIds] = await Promise.all([
      listAccounts(d1, userId, includeArchived),
      // Only Cards & Accounts asks for the archived ones, and only there can one be deleted.
      includeArchived ? listUnusedAccountIds(d1, userId) : undefined,
    ]);
    return jsonOk({ accounts, unusedIds });
  } catch (error) {
    return handleApiError(error, "GET /api/accounts");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = createAccountSchema.parse(await request.json());
    const d1 = await getD1();
    const account = await createAccount(d1, auth.session.user.id, body);
    return jsonOk({ account }, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/accounts");
  }
}
