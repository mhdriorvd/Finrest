"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { PageTransition } from "@/src/components/motion/MotionPrimitives";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { FinrestLogo, MoonIcon, SunIcon } from "@/src/components/ui/Icons";
import { PasswordInput } from "@/src/components/ui/FormControls";

export default function RegisterPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useAppPreferences();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ displayName, email, password }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pendaftaran gagal.");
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
                <span>Akun Pribadi Terpisah di Cloudflare D1</span>
              </span>
              <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight">
                Rapihin cashflow, cicilan, dan tabungan terpisah dalam hitungan menit.
              </h2>
            </div>
            <div className="hero-glass-tile relative z-10 rounded-[20px] p-5 space-y-2.5 text-sm text-white/90">
              <p className="font-bold">Yang langsung siap begitu akun aktif:</p>
              <ul className="space-y-2 text-xs text-white/85">
                {[
                  "19 kategori transaksi sehari-hari sudah tersedia otomatis",
                  "Mode Privasi 1 klik buat nyamarin saldo dan nomor rekening di tempat umum",
                  "Ekspor CSV, Excel, backup JSON penuh, dan laporan bulanan PDF",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: "#6EE7B7" }}
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="lg:col-span-6 surface-card rounded-[28px] p-6 sm:p-10 flex flex-col justify-center">
            <h1
              className="text-2xl sm:text-3xl font-extrabold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Buat akun Finrest
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Data tiap akun tersimpan terpisah, jadi privasi kamu tetap terjaga.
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
                  htmlFor="reg-name"
                  className="block text-sm font-semibold mb-1.5"
                  style={{ color: "var(--text-primary)" }}
                >
                  Nama panggilan
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={2}
                  placeholder="Misal: Rian"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="control-input"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-sm font-semibold mb-1.5"
                  style={{ color: "var(--text-primary)" }}
                >
                  Email
                </label>
                <input
                  id="reg-email"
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
                <label
                  htmlFor="reg-password"
                  className="block text-sm font-semibold mb-1.5"
                  style={{ color: "var(--text-primary)" }}
                >
                  Kata sandi (minimal 8 karakter)
                </label>
                <PasswordInput
                  id="reg-password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Buat kata sandi kuat"
                  value={password}
                  onChange={setPassword}
                />
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full rounded-full mt-2 min-h-[48px]">
                {submitting ? "Lagi bikin akun..." : "Daftar Sekarang"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm" style={{ color: "var(--text-secondary)" }}>
              Sudah punya akun?{" "}
              <Link
                href="/login"
                className="font-bold underline"
                style={{ color: "var(--brand-primary)" }}
              >
                Masuk di sini
              </Link>
            </p>
          </section>
        </PageTransition>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs" style={{ color: "var(--text-secondary)" }}>
        Data kamu tersimpan terpisah per akun di Cloudflare D1.
      </footer>
    </div>
  );
}
