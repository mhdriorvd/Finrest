import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { getPaydaySetup } from "@/src/modules/planner/service";

const monthSchema = z.string().regex(/^\d{4}-\d{2}$/);

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const month = monthSchema.parse(new URL(request.url).searchParams.get("month"));
    const d1 = await getD1();
    const setup = await getPaydaySetup(d1, auth.session.user.id, month);
    return jsonOk({ setup });
  } catch (error) {
    return handleApiError(error, "GET /api/planner/setup");
  }
}
