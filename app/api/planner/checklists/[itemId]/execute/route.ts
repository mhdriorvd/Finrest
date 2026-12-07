import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { getTodayISO } from "@/src/lib/format/currency";
import { executePaydayChecklistItem } from "@/src/modules/planner/service";

export async function POST(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { itemId } = await context.params;
    let date = getTodayISO();
    try {
      const body = z
        .object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
        .parse(await request.json());
      date = body.date;
    } catch {
      date = getTodayISO();
    }
    const d1 = await getD1();
    const result = await executePaydayChecklistItem(d1, auth.session.user.id, itemId, date);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/planner/checklists/[itemId]/execute");
  }
}
