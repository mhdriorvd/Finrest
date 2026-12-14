"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { PageTransition } from "@/src/components/motion/MotionPrimitives";
import { FinrestLogo } from "@/src/components/ui/Icons";
import { PasswordInput } from "@/src/components/ui/FormControls";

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
      setError(err instanceof Error ? err.message : "Gagal membuat token reset.");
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
      setMessage("Kata sandi sudah diganti. Kamu bisa langsung masuk pakai kata sandi baru.");
      setDevToken(null);
      setNewPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset kata sandi gagal.");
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
        <PageTransition className="surface-card rounded-[26px] p-7 sm:p-9">
          <h1 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--text-primary)" }}>
            Reset Kata Sandi
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Bikin token sekali pakai (berlaku 30 menit), lalu simpan kata sandi baru kamu.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-2xl p-3.5 text-sm font-medium"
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
              className="mt-4 rounded-2xl p-3.5 text-sm font-medium"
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
              className="mt-3 rounded-2xl p-3.5 text-xs break-all font-mono-account"
              style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-primary)" }}
            >
              Token reset lokal: {devToken}
            </div>
          )}

          <form onSubmit={handleRequestToken} className="mt-5 space-y-3">
            <div>
              <label htmlFor="reset-email" className="block text-sm font-semibold mb-1">
                Email akun
              </label>
              <input
                id="reset-email"
                type="email"
                required
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="control-input"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-secondary w-full rounded-full">
              Buat Token Reset
            </button>
          </form>

          <hr className="my-5" style={{ borderColor: "var(--border-subtle)" }} />

          <form onSubmit={handleConfirmReset} className="space-y-3">
            <div>
              <label htmlFor="reset-token" className="block text-sm font-semibold mb-1">
                Token reset
              </label>
              <input
                id="reset-token"
                type="text"
                required
                placeholder="Tempel token reset"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="control-input font-mono-account text-sm"
              />
            </div>
            <div>
              <label htmlFor="reset-new-pw" className="block text-sm font-semibold mb-1">
                Kata sandi baru (minimal 8 karakter)
              </label>
              <PasswordInput
                id="reset-new-pw"
                required
                minLength={8}
                placeholder="Kata sandi baru"
                value={newPassword}
                onChange={setNewPassword}
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full rounded-full">
              Simpan Kata Sandi Baru
            </button>
          </form>

          <p className="mt-5 text-center text-sm">
            <Link href="/login" className="font-semibold hover:underline" style={{ color: "var(--brand-accent)" }}>
              Balik ke halaman Masuk
            </Link>
          </p>
        </PageTransition>
      </main>
      <div />
    </div>
  );
}
