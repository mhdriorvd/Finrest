import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { executeRecurringRule } from "@/src/modules/recurring/service";

const executeSchema = z
  .object({
    amount: z.number().int().positive().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .optional();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    let body: z.infer<typeof executeSchema> = undefined;
    try {
      body = executeSchema.parse(await request.json());
    } catch {
      body = undefined;
    }
    const d1 = await getD1();
    const result = await executeRecurringRule(d1, auth.session.user.id, id, body);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/recurring/[id]/execute");
  }
}
