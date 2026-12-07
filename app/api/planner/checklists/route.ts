import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import {
  createPaydayChecklist,
  createPaydayChecklistSchema,
  listPaydayChecklists,
} from "@/src/modules/planner/service";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const d1 = await getD1();
    const checklists = await listPaydayChecklists(d1, auth.session.user.id);
    return jsonOk({ checklists });
  } catch (error) {
    return handleApiError(error, "GET /api/planner/checklists");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = createPaydayChecklistSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await createPaydayChecklist(d1, auth.session.user.id, body);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/planner/checklists");
  }
}
