"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { PageTransition } from "@/src/components/motion/MotionPrimitives";
import { AuthScenePanel } from "@/src/components/auth/AuthScenePanel";
import { FinrestLogo } from "@/src/components/ui/Icons";
import { PasswordInput } from "@/src/components/ui/FormControls";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk ke akun.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <FinrestLogo />
        <Link
          href="/register"
          className="text-xs sm:text-sm font-semibold rounded-full px-4 py-2 transition-colors"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        >
          Buat Akun
        </Link>
      </header>

      <main id="main-content" className="max-w-5xl w-full mx-auto my-6 sm:my-8">
        <PageTransition className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          {/* Mobile Compact Day/Night Atmospheric Header */}
          <div className="lg:hidden">
            <AuthScenePanel mode="login" compactMobile />
          </div>

          {/* Desktop Full Day/Night Editorial Scene (Ref 1 + Ref 3) */}
          <div className="hidden lg:flex lg:col-span-6">
            <div className="w-full flex">
              <div className="w-full">
                <AuthScenePanel mode="login" />
              </div>
            </div>
          </div>

          {/* Clean Modern Fintech Auth Form */}
          <section className="lg:col-span-6 surface-card rounded-[28px] p-6 sm:p-10 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto">
              <p
                className="text-xs font-bold uppercase tracking-[0.08em]"
                style={{ color: "var(--brand-accent)" }}
              >
                Selamat Datang Kembali
              </p>
              <h1
                className="mt-1.5 text-2xl sm:text-[1.85rem] font-extrabold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Masuk ke Finrest
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Lanjut pantau cashflow, kartu rekening, dan target tabungan kamu.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-5 rounded-[14px] p-3.5 text-sm font-medium"
                  style={{
                    backgroundColor: "var(--status-danger-bg)",
                    color: "var(--status-danger)",
                  }}
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="login-email" className="field-label">
                    Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="control-input"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="text-[13px] font-semibold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Kata sandi
                    </label>
                    <Link
                      href="/reset-password"
                      className="text-xs font-semibold hover:underline"
                      style={{ color: "var(--brand-accent)" }}
                    >
                      Lupa password?
                    </Link>
                  </div>
                  <PasswordInput
                    id="login-password"
                    required
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={setPassword}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary w-full rounded-full mt-2 min-h-[48px] text-[15px]"
                >
                  {submitting ? "Lagi ngecek akun..." : "Masuk Sekarang →"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm" style={{ color: "var(--text-secondary)" }}>
                Belum punya akun?{" "}
                <Link
                  href="/register"
                  className="font-bold hover:underline"
                  style={{ color: "var(--brand-accent)" }}
                >
                  Buat akun baru
                </Link>
              </p>
            </div>
          </section>
        </PageTransition>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs" style={{ color: "var(--text-secondary)" }}>
        Finrest tidak pernah meminta PIN, password mobile banking, CVV, atau kode OTP bank kamu.
      </footer>
    </div>
  );
}
