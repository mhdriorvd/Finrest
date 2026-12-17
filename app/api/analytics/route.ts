import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { getCurrentMonthISO } from "@/src/lib/format/currency";
import { MONTH_PATTERN } from "@/src/lib/format/period";
import { getAnalyticsOverview } from "@/src/modules/analytics/service";

const monthSchema = z.string().regex(MONTH_PATTERN, "The month must look like YYYY-MM.");

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const url = new URL(request.url);
    const month = monthSchema.parse(url.searchParams.get("month") || getCurrentMonthISO());
    const monthsRange = url.searchParams.get("range") === "12" ? 12 : 6;
    const d1 = await getD1();
    const overview = await getAnalyticsOverview(d1, auth.session.user.id, {
      month,
      monthsRange,
    });
    return jsonOk(overview);
  } catch (error) {
    return handleApiError(error, "GET /api/analytics");
  }
}
