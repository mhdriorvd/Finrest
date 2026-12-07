import { getD1 } from "@/src/db";
import { handleApiError, jsonOk } from "@/src/lib/api/http";
import { verifySameOrigin } from "@/src/lib/security/csrf";
import { confirmResetSchema, requestResetSchema } from "@/src/modules/auth/schema";
import { confirmPasswordReset, createLocalResetToken } from "@/src/modules/auth/service";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return Response.json({ ok: false, error: "Origin tidak valid." }, { status: 403 });
    }
    const body = requestResetSchema.parse(await request.json());
    const d1 = await getD1();
    const result = await createLocalResetToken(d1, body.email);
    const url = new URL(request.url);
    const isLocalHost =
      url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname.endsWith(".local");

    return jsonOk({
      message:
        "Jika email terdaftar, token reset sementara (berlaku 30 menit) telah dibuat.",
      // Return raw token only in local/dev environment per V1.1 specification.
      ...(isLocalHost && result.resetToken
        ? { devResetToken: result.resetToken, expiresAt: result.expiresAt }
        : {}),
    });
  } catch (error) {
    return handleApiError(error, "POST /api/auth/reset-token");
  }
}

export async function PUT(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return Response.json({ ok: false, error: "Origin tidak valid." }, { status: 403 });
    }
    const body = confirmResetSchema.parse(await request.json());
    const d1 = await getD1();
    await confirmPasswordReset(d1, body.token, body.newPassword);
    return jsonOk({ reset: true });
  } catch (error) {
    return handleApiError(error, "PUT /api/auth/reset-token");
  }
}
