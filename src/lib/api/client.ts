"use client";

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "same-origin",
  });

  const payload = (await res.json().catch(() => ({}))) as ApiResponse<T>;
  if (!res.ok || !payload.ok) {
    throw new Error(payload.error || "Request failed. Try again.");
  }
  return payload.data as T;
}
