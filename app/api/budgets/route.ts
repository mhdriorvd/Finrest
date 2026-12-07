import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { getCurrentMonthISO } from "@/src/lib/format/currency";
import {
  copyBudgetsFromPreviousMonth,
  listBudgetsForMonth,
  upsertBudget,
  upsertBudgetSchema,
} from "@/src/modules/budgets/repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const url = new URL(request.url);
    const month = url.searchParams.get("month") || getCurrentMonthISO();
    const d1 = await getD1();
    const data = await listBudgetsForMonth(d1, auth.session.user.id, month);
    return jsonOk(data);
  } catch (error) {
    return handleApiError(error, "GET /api/budgets");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = upsertBudgetSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await upsertBudget(d1, auth.session.user.id, body);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/budgets");
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = z
      .object({ targetMonth: z.string().regex(/^\d{4}-\d{2}$/) })
      .parse(await request.json());
    const d1 = await getD1();
    const result = await copyBudgetsFromPreviousMonth(d1, auth.session.user.id, body.targetMonth);
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error, "PUT /api/budgets");
  }
}
