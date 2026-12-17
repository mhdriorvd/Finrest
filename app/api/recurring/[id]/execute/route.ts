import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { executeRecurringRule } from "@/src/modules/recurring/service";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const executeSchema = z.object({
  amount: z.number().int().positive("The amount must be above 0."),
  date: dateSchema,
  dueDate: dateSchema,
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const body = executeSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await executeRecurringRule(d1, auth.session.user.id, id, body);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/recurring/[id]/execute");
  }
}
