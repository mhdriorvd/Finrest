import { ZodError } from "zod";
import { verifySameOrigin } from "@/src/lib/security/csrf";
import { getSessionFromRequest } from "@/src/modules/auth/cookie";
import { AuthError, type SessionContext } from "@/src/modules/auth/service";

export class AppError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function jsonOk<T>(data: T, status = 200, headers?: HeadersInit): Response {
  return Response.json({ ok: true, data }, { status, headers });
}

export function jsonError(message: string, status = 400, details?: unknown): Response {
  return Response.json(
    { ok: false, error: message, ...(details ? { details } : {}) },
    { status }
  );
}

export function handleApiError(error: unknown, context: string): Response {
  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return jsonError(firstIssue?.message ?? "Some of the data is not valid.", 400, error.issues);
  }
  if (error instanceof AuthError || error instanceof AppError) {
    return jsonError(error.message, error.status);
  }
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("UNIQUE constraint failed: savings_goals")) {
    return jsonError(
      "Another active savings goal already uses this account. Choose a different one or create a new account.",
      409
    );
  }
  console.error(JSON.stringify({ level: "error", context, error: message }));
  return jsonError("Something went wrong on the server. Try again.", 500);
}

export async function requireApiSession(
  request: Request
): Promise<{ session: SessionContext } | { response: Response }> {
  if (!verifySameOrigin(request)) {
    return { response: jsonError("Request refused (origin does not match).", 403) };
  }
  const session = await getSessionFromRequest(request);
  if (!session) {
    return { response: jsonError("Your session has ended. Sign in again.", 401) };
  }
  return { session };
}
