"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { AuthSplitShell, AuthUnderlineInput } from "@/src/components/auth/AuthSplitShell";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devToken, setDevToken] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRequestToken(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string; devResetToken?: string }>(
        "/api/auth/reset-token",
        {
          method: "POST",
          body: JSON.stringify({ email }),
        }
      );
      setMessage(res.message);
      if (res.devResetToken) {
        setDevToken(res.devResetToken);
        setToken(res.devResetToken);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate a reset token.");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmReset(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      await apiRequest("/api/auth/reset-token", {
        method: "PUT",
        body: JSON.stringify({ token, newPassword }),
      });
      setMessage("Password updated. You can log in with your new password now.");
      setDevToken(null);
      setNewPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthSplitShell formAriaLabel="Reset password form">
      <div>
        <div>
          <h1
            className="text-[length:var(--type-title)] font-bold leading-[1.15] tracking-[-0.03em]"
            style={{ color: "var(--text-primary)" }}
          >
            Reset password
          </h1>
          <p
            className="mt-2.5 text-base font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            Generate a reset token, then set your new password
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-[12px] p-3.5 text-sm font-bold leading-[1.5]"
            style={{
              backgroundColor: "var(--status-danger-bg)",
              color: "var(--status-danger)",
            }}
          >
            {error}
          </div>
        )}
        {message && (
          <div
            role="status"
            className="mt-6 rounded-[12px] p-3.5 text-sm font-bold leading-[1.5]"
            style={{
              backgroundColor: "var(--status-success-bg)",
              color: "var(--status-success)",
            }}
          >
            {message}
          </div>
        )}
        {devToken && (
          <div
            className="mt-4 rounded-[12px] p-3.5 text-sm font-normal leading-[1.5] break-all font-mono-account"
            style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-primary)" }}
          >
            Local reset token: {devToken}
          </div>
        )}

        <form onSubmit={handleRequestToken} className="mt-9 space-y-6">
          <AuthUnderlineInput
            id="reset-email"
            label="E-mail"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={setEmail}
          />

          <button type="submit" disabled={loading} className="btn-secondary w-full min-h-[46px]">
            Generate reset token
          </button>
        </form>

        <hr className="my-8" style={{ borderColor: "var(--border-subtle)" }} />

        <form onSubmit={handleConfirmReset} className="space-y-7">
          <AuthUnderlineInput
            id="reset-token"
            label="Reset token"
            type="text"
            required
            mono
            value={token}
            onChange={setToken}
          />

          <AuthUnderlineInput
            id="reset-new-pw"
            label="New password (min. 8 characters)"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={newPassword}
            onChange={setNewPassword}
          />

          <div className="pt-1">
            <button type="submit" disabled={loading} className="btn-primary w-full min-h-[48px] text-base">
              Save new password
            </button>
          </div>
        </form>

        <p className="mt-6 text-center text-sm leading-[1.5]">
          <Link
            href="/login"
            className="font-bold hover:underline"
            style={{ color: "var(--brand-accent)" }}
          >
            Back to log in
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
}
