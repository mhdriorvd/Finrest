import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { markPaydayTransferSent, undoPaydayTransferSent } from "@/src/modules/planner/service";

const sentSchema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const { date } = sentSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await markPaydayTransferSent(d1, auth.session.user.id, id, date);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error, "POST /api/planner/transfers/[id]/sent");
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const { id } = await context.params;
    const d1 = await getD1();
    await undoPaydayTransferSent(d1, auth.session.user.id, id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error, "DELETE /api/planner/transfers/[id]/sent");
  }
}
