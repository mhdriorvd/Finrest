import { z } from "zod";
import { getD1 } from "@/src/db";
import { handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { previewSmartSplitForUser } from "@/src/modules/planner/service";

const previewSchema = z.object({
  incomeAmount: z.number().int().min(0),
  essentialExpenseAmount: z.number().int().min(0).optional(),
  debtStrategy: z.enum(["avalanche", "snowball", "custom"]).default("avalanche"),
  override: z
    .object({
      emergencyPercent: z.number().int().min(0).max(100),
      extraDebtPercent: z.number().int().min(0).max(100),
      goalsPercent: z.number().int().min(0).max(100),
    })
    .optional(),
});

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const body = previewSchema.parse(await request.json());
    const d1 = await getD1();
    const split = await previewSmartSplitForUser(d1, auth.session.user.id, body);
    return jsonOk({ split });
  } catch (error) {
    return handleApiError(error, "POST /api/planner/preview");
  }
}
