import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { listTransactionsForExport } from "@/src/modules/portability/transactions";

const periodSchema = z
  .string({ invalid_type_error: "Choose a month or a year." })
  .regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, "The period must look like YYYY-MM or YYYY.");

/** Everything in a month or a year, for an Excel or CSV file. */
export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const period = periodSchema.parse(new URL(request.url).searchParams.get("period"));
    const d1 = await getD1();
    const transactions = await listTransactionsForExport(d1, auth.session.user.id, period);
    return jsonOk({ transactions });
  } catch (error) {
    return handleApiError(error, "GET /api/portability/transactions");
  }
}
