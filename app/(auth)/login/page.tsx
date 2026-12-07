"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { PageTransition } from "@/src/components/motion/MotionPrimitives";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { FinrestLogo, MoonIcon, SunIcon } from "@/src/components/ui/Icons";
import { PasswordInput } from "@/src/components/ui/FormControls";

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useAppPreferences();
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
    <div className="min-h-dvh flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <FinrestLogo />
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "light" ? "Ubah ke tema gelap" : "Ubah ke tema terang"}
          className="glass-pill inline-flex h-11 w-11 items-center justify-center rounded-full"
          style={{ color: "var(--text-primary)" }}
        >
          {theme === "light" ? <MoonIcon size={18} /> : <SunIcon size={18} />}
        </button>
      </header>

      <main id="main-content" className="max-w-5xl w-full mx-auto my-8">
        <PageTransition className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <section className="hidden lg:flex lg:col-span-6 hero-emerald-card rounded-[28px] p-9 flex-col justify-between">
            <div className="relative z-10">
              <span className="hero-glass-tile inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold text-white/95">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "#6EE7B7" }} aria-hidden="true" />
                <span>Keuangan Pribadi Multi-Rekening</span>
              </span>
              <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight">
                Pisahin rekening tabungan, beresin cicilan lebih tenang.
              </h2>
            </div>

            <div className="relative z-10 space-y-3 mt-8">
              {[
                {
                  title: "Cashflow & Budget",
                  desc: "Pantau uang masuk-keluar harian lengkap dengan sinyal pas budget masuk 80% atau tembus 100%.",
                },
                {
                  title: "Strategi Avalanche & Snowball",
                  desc: "Cek urutan bayar cicilan paling hemat bunga lengkap dengan jadwal per bulan.",
                },
                {
                  title: "Tabungan 1-ke-1 & Payday Checklist",
                  desc: "Satu tujuan, satu nomor rekening terpisah. Tinggal salin dan transfer pas hari gajian.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="hero-glass-tile rounded-[18px] p-4 flex items-start gap-3"
                >
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: "#6EE7B7" }}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs text-white/80 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-6 surface-card rounded-[28px] p-6 sm:p-10 flex flex-col justify-center">
            <h1
              className="text-2xl sm:text-3xl font-extrabold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Masuk ke Finrest
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Lanjut pantau cashflow, progres cicilan, dan tabungan kamu.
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
                <label
                  htmlFor="login-email"
                  className="block text-sm font-semibold mb-1.5"
                  style={{ color: "var(--text-primary)" }}
                >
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
                    className="block text-sm font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Kata sandi
                  </label>
                  <Link
                    href="/reset-password"
                    className="text-xs font-semibold underline"
                    style={{ color: "var(--brand-primary)" }}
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

              <button type="submit" disabled={submitting} className="btn-primary w-full rounded-full mt-2 min-h-[48px]">
                {submitting ? "Lagi ngecek akun..." : "Masuk"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm" style={{ color: "var(--text-secondary)" }}>
              Belum punya akun?{" "}
              <Link
                href="/register"
                className="font-bold underline"
                style={{ color: "var(--brand-primary)" }}
              >
                Buat akun dulu
              </Link>
            </p>
          </section>
        </PageTransition>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs" style={{ color: "var(--text-secondary)" }}>
        Finrest gak pernah minta PIN, password mobile banking, CVV, atau kode OTP bank kamu.
      </footer>
    </div>
  );
}
