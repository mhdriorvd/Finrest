"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { PageTransition } from "@/src/components/motion/MotionPrimitives";
import { useRealtimeAuthTheme } from "@/src/components/auth/useRealtimeAuthTheme";
import { FinrestLogo } from "@/src/components/ui/Icons";
import { PasswordInput } from "@/src/components/ui/FormControls";

export default function ResetPasswordPage() {
  useRealtimeAuthTheme();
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
    <div className="min-h-dvh flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-md w-full mx-auto">
        <Link href="/login">
          <FinrestLogo />
        </Link>
      </header>

      <main id="main-content" className="max-w-md w-full mx-auto my-8 space-y-5">
        <PageTransition className="bento-card p-6 sm:p-8">
          <h1 className="text-[28px] font-bold leading-[1.2] tracking-[-0.025em]" style={{ color: "var(--text-primary)" }}>
            Reset password
          </h1>
          <p className="mt-1.5 text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
            Generate a one-time reset token (valid for 30 minutes), then save a new password.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-2xl p-3.5 text-sm font-bold leading-[1.5]"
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
              className="mt-4 rounded-2xl p-3.5 text-sm font-bold leading-[1.5]"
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
              className="mt-3 rounded-2xl p-3.5 text-sm font-normal leading-[1.5] break-all font-mono-account"
              style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-primary)" }}
            >
              Local reset token: {devToken}
            </div>
          )}

          <form onSubmit={handleRequestToken} className="mt-5 space-y-3">
            <div>
              <label htmlFor="reset-email" className="field-label">
                Account email
              </label>
              <input
                id="reset-email"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="control-input"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-secondary w-full">
              Generate reset token
            </button>
          </form>

          <hr className="my-5" style={{ borderColor: "var(--border-subtle)" }} />

          <form onSubmit={handleConfirmReset} className="space-y-3">
            <div>
              <label htmlFor="reset-token" className="field-label">
                Reset token
              </label>
              <input
                id="reset-token"
                type="text"
                required
                placeholder="Paste reset token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="control-input font-mono-account text-sm"
              />
            </div>
            <div>
              <label htmlFor="reset-new-pw" className="field-label">
                New password (at least 8 characters)
              </label>
              <PasswordInput
                id="reset-new-pw"
                required
                minLength={8}
                placeholder="Enter new password"
                value={newPassword}
                onChange={setNewPassword}
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              Save new password
            </button>
          </form>

          <p className="mt-5 text-center text-sm leading-[1.5]">
            <Link href="/login" className="font-bold hover:underline" style={{ color: "var(--brand-accent)" }}>
              Back to log in
            </Link>
          </p>
        </PageTransition>
      </main>
      <div />
    </div>
  );
}
