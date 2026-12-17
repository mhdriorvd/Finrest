import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { listAccounts } from "@/src/modules/accounts/repository";
import {
  createSavingsGoal,
  createSavingsGoalSchema,
  getEmergencyFundSummary,
  listSavingsGoals,
} from "@/src/modules/savings/repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const d1 = await getD1();
    const [goals, accounts, emergency] = await Promise.all([
      listSavingsGoals(d1, auth.session.user.id),
      listAccounts(d1, auth.session.user.id, false),
      getEmergencyFundSummary(d1, auth.session.user.id),
    ]);

    const availableAccounts = accounts.filter(
      (a) => !a.linkedSavingsGoalId && a.accountNumber.trim().length >= 4
    );
    return jsonOk({ goals, availableAccounts, accounts, emergency });
  } catch (error) {
    return handleApiError(error, "GET /api/savings");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = createSavingsGoalSchema.parse(await request.json());
    const d1 = await getD1();
    const goal = await createSavingsGoal(d1, auth.session.user.id, body);
    return jsonOk({ goal }, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/savings");
  }
}
