"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { PageTransition } from "@/src/components/motion/MotionPrimitives";
import { AuthScenePanel } from "@/src/components/auth/AuthScenePanel";
import { useRealtimeAuthTheme } from "@/src/components/auth/useRealtimeAuthTheme";
import { PasswordInput } from "@/src/components/ui/FormControls";

const MOBILE_MIDNIGHT_VARS = {
  "--bg-input": "rgba(255, 255, 255, 0.08)",
  "--bg-input-hover": "rgba(255, 255, 255, 0.12)",
  "--border-input": "rgba(144, 224, 239, 0.22)",
  "--border-input-hover": "rgba(144, 224, 239, 0.45)",
  "--text-primary": "#F0F8FF",
  "--text-secondary": "#9CB8D4",
  "--text-placeholder": "#98B7D6",
  "--brand-accent": "#90E0EF",
  "--brand-focus": "#90E0EF",
  "--bg-subtle": "rgba(255, 255, 255, 0.1)",
  "--status-danger": "#FCA5A5",
  "--status-danger-bg": "rgba(239, 68, 68, 0.2)",
} as CSSProperties;

export default function RegisterPage() {
  const router = useRouter();
  const { authTheme, isDark, greeting, dateLabel, timeLabel, toggleAuthTheme } =
    useRealtimeAuthTheme();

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
      setError(err instanceof Error ? err.message : "Could not create your account. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const mobileCanvasBg = isDark ? "#07162E" : "#0B1B34";

  return (
    <main id="main-content">
      {/* Mobile Full-Bleed Scenic Flow */}
      <div
        className="lg:hidden min-h-dvh flex flex-col transition-colors duration-300"
        style={{ backgroundColor: mobileCanvasBg, color: "#F0F8FF" }}
      >
        <AuthScenePanel
          mode="register"
          variant="mobile"
          theme={authTheme}
          greeting={greeting}
          dateLabel={dateLabel}
          timeLabel={timeLabel}
          onToggleTheme={toggleAuthTheme}
        />

        <div
          className="relative z-10 flex-1 flex flex-col justify-between px-5 pb-8 -mt-2"
          style={MOBILE_MIDNIGHT_VARS}
        >
          <PageTransition className="w-full max-w-md mx-auto space-y-5">
            <div>
              <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em] text-white">
                Create your account
              </h2>
              <p className="mt-1 text-sm font-normal leading-[1.5] text-[#9CB8D4]">
                Each account keeps its own isolated data, so your balances stay private.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[12px] p-3 text-sm font-bold leading-[1.5]"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  color: "var(--status-danger)",
                }}
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="m-reg-name" className="field-label">
                  Display name
                </label>
                <input
                  id="m-reg-name"
                  type="text"
                  required
                  minLength={2}
                  placeholder="For example: Rio"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="control-input"
                />
              </div>

              <div>
                <label htmlFor="m-reg-email" className="field-label">
                  Email
                </label>
                <input
                  id="m-reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="control-input"
                />
              </div>

              <div>
                <label htmlFor="m-reg-password" className="field-label">
                  Password (at least 8 characters)
                </label>
                <PasswordInput
                  id="m-reg-password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Choose a strong password"
                  value={password}
                  onChange={setPassword}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center rounded-[12px] min-h-[48px] text-base font-bold leading-[1.5] text-white transition-all hover:brightness-110 active:scale-[0.985] disabled:opacity-55"
                style={{
                  background: "linear-gradient(135deg, #0077B6 0%, #0096C7 100%)",
                  boxShadow: "0 12px 26px -10px rgba(0, 150, 199, 0.55)",
                }}
              >
                {submitting ? "Creating account..." : "Create account"}
              </button>
            </form>

            <p className="text-center text-sm font-normal leading-[1.5] text-[#9CB8D4]">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-bold hover:underline"
                style={{ color: "#90E0EF" }}
              >
                Log in
              </Link>
            </p>
          </PageTransition>

          <footer className="w-full max-w-md mx-auto pt-8 text-center text-sm font-normal leading-[1.5] text-[#9CB8D4]">
            Your financial records are stored per account in Cloudflare D1.
          </footer>
        </div>
      </div>

      {/* Desktop Full-Bleed Split Screen */}
      <div className="hidden lg:grid min-h-dvh lg:grid-cols-12">
        <div className="lg:col-span-6 p-4 xl:p-5">
          <AuthScenePanel
            mode="register"
            variant="desktop"
            theme={authTheme}
            greeting={greeting}
            dateLabel={dateLabel}
            timeLabel={timeLabel}
            onToggleTheme={toggleAuthTheme}
          />
        </div>

        <section
          aria-label="Create account form"
          className="lg:col-span-6 flex flex-col justify-between p-8 lg:px-12 xl:px-16 transition-colors duration-300"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div className="w-full max-w-[420px] mx-auto flex items-center justify-end pt-1">
            <Link href="/login" className="btn-secondary min-h-[38px] px-3.5 text-sm">
              Log in
            </Link>
          </div>

          <PageTransition className="w-full max-w-[420px] mx-auto my-6 space-y-6">
            <div>
              <p
                className="text-sm font-bold leading-[1.5]"
                style={{ color: "var(--brand-accent)" }}
              >
                New account
              </p>
              <h1
                className="mt-1.5 text-[28px] font-bold leading-[1.2] tracking-[-0.025em]"
                style={{ color: "var(--text-primary)" }}
              >
                Create your Finrest account
              </h1>
              <p className="mt-1.5 text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                Each account keeps its own isolated data, so your balances stay private.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[12px] p-3.5 text-sm font-bold leading-[1.5]"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  color: "var(--status-danger)",
                }}
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="field-label">
                  Display name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={2}
                  placeholder="For example: Rio"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="control-input"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="field-label">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="control-input"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="field-label">
                  Password (at least 8 characters)
                </label>
                <PasswordInput
                  id="reg-password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Choose a strong password"
                  value={password}
                  onChange={setPassword}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full mt-2 min-h-[46px] text-base"
              >
                {submitting ? "Creating account..." : "Create account"}
              </button>
            </form>

            <p className="text-center text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-bold hover:underline"
                style={{ color: "var(--brand-accent)" }}
              >
                Log in
              </Link>
            </p>
          </PageTransition>

          <footer
            className="w-full max-w-[420px] mx-auto pb-1 text-center text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            Your financial records are stored per account in Cloudflare D1.
          </footer>
        </section>
      </div>
    </main>
  );
}
