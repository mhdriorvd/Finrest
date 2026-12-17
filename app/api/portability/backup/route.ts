import { getD1 } from "@/src/db";
import { AppError, handleApiError, jsonOk, requireApiSession } from "@/src/lib/api/http";
import { backupPayloadSchema, DAMAGED_BACKUP } from "@/src/modules/portability/backup-schema";
import { exportUserBackupJson, restoreUserBackupJson } from "@/src/modules/portability/service";

export async function GET(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const d1 = await getD1();
    const backup = await exportUserBackupJson(d1, auth.session.user.id);
    return jsonOk(backup);
  } catch (error) {
    return handleApiError(error, "GET /api/portability/backup");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiSession(request);
    if ("response" in auth) return auth.response;
    const payload = backupPayloadSchema.safeParse(await request.json().catch(() => null));
    if (!payload.success) throw new AppError(DAMAGED_BACKUP, 400);
    const d1 = await getD1();
    const result = await restoreUserBackupJson(d1, auth.session.user.id, payload.data);
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error, "POST /api/portability/backup");
  }
}
