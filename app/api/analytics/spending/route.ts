import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { MONTH_PATTERN } from "@/src/lib/format/period";
import { getMonthSpending } from "@/src/modules/analytics/spending";

const monthSchema = z
  .string({ invalid_type_error: "Choose a month." })
  .regex(MONTH_PATTERN, "The month must look like YYYY-MM.");

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const month = monthSchema.parse(new URL(request.url).searchParams.get("month"));
    const d1 = await getD1();
    return jsonOk(await getMonthSpending(d1, auth.session.user.id, month));
  } catch (error) {
    return handleApiError(error, "GET /api/analytics/spending");
  }
}
