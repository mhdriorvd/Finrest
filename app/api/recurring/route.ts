import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  createRecurringRule,
  createRecurringSchema,
  listDueReminders,
  listRecurringRules,
} from "@/src/modules/recurring/service";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const d1 = await getD1();
    const [rules, reminders] = await Promise.all([
      listRecurringRules(d1, auth.session.user.id),
      listDueReminders(d1, auth.session.user.id),
    ]);
    return jsonOk({ rules, reminders });
  } catch (error) {
    return handleApiError(error, "GET /api/recurring");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = createRecurringSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await createRecurringRule(d1, auth.session.user.id, body);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/recurring");
  }
}
