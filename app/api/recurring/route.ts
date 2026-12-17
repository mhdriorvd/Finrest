import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  createRecurringRule,
  createRecurringSchema,
  getBillsOverview,
} from "@/src/modules/recurring/service";

/** The day where the user is, which can be another one than on the server. */
const todaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const today = todaySchema.parse(new URL(request.url).searchParams.get("today"));
    const d1 = await getD1();
    return jsonOk(await getBillsOverview(d1, auth.session.user.id, today));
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
