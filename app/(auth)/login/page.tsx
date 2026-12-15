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

export default function LoginPage() {
  const router = useRouter();
  const { authTheme, isDark, greeting, dateLabel, timeLabel, toggleAuthTheme } =
    useRealtimeAuthTheme();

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
      setError(
        err instanceof Error ? err.message : "Could not sign in. Check your email and password."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const mobileCanvasBg = isDark ? "#07162E" : "#0B1B34";

  return (
    <main id="main-content">
      {/* Mobile Full-Bleed Scenic Flow (matching reference image seamlessly) */}
      <div
        className="lg:hidden min-h-dvh flex flex-col transition-colors duration-300"
        style={{ backgroundColor: mobileCanvasBg, color: "#F0F8FF" }}
      >
        <AuthScenePanel
          mode="login"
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
                Log in to Finrest
              </h2>
              <p className="mt-1 text-sm font-normal leading-[1.5] text-[#9CB8D4]">
                Check your cashflow, bank card balances, and savings goals.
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
                <label htmlFor="m-login-email" className="field-label">
                  Email
                </label>
                <input
                  id="m-login-email"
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
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="m-login-password" className="text-sm font-bold leading-[1.5] text-white">
                    Password
                  </label>
                  <Link
                    href="/reset-password"
                    className="text-sm font-bold leading-[1.5] hover:underline"
                    style={{ color: "#90E0EF" }}
                  >
                    Forgot password?
                  </Link>
                </div>
                <PasswordInput
                  id="m-login-password"
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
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
                {submitting ? "Signing in..." : "Log in"}
              </button>
            </form>

            <p className="text-center text-sm font-normal leading-[1.5] text-[#9CB8D4]">
              New to Finrest?{" "}
              <Link
                href="/register"
                className="font-bold hover:underline"
                style={{ color: "#90E0EF" }}
              >
                Create an account
              </Link>
            </p>
          </PageTransition>

          <footer className="w-full max-w-md mx-auto pt-8 text-center text-sm font-normal leading-[1.5] text-[#9CB8D4]">
            Finrest never asks for your bank PIN, mobile banking password, CVV, or OTP codes.
          </footer>
        </div>
      </div>

      {/* Desktop Full-Bleed Split Screen */}
      <div className="hidden lg:grid min-h-dvh lg:grid-cols-12">
        <div className="lg:col-span-6 p-4 xl:p-5">
          <AuthScenePanel
            mode="login"
            variant="desktop"
            theme={authTheme}
            greeting={greeting}
            dateLabel={dateLabel}
            timeLabel={timeLabel}
            onToggleTheme={toggleAuthTheme}
          />
        </div>

        <section
          aria-label="Log in form"
          className="lg:col-span-6 flex flex-col justify-between p-8 lg:px-12 xl:px-16 transition-colors duration-300"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div className="w-full max-w-[420px] mx-auto flex items-center justify-end pt-1">
            <Link href="/register" className="btn-secondary min-h-[38px] px-3.5 text-sm">
              Create account
            </Link>
          </div>

          <PageTransition className="w-full max-w-[420px] mx-auto my-6 space-y-6">
            <div>
              <p
                className="text-sm font-bold leading-[1.5]"
                style={{ color: "var(--brand-accent)" }}
              >
                Account access
              </p>
              <h1
                className="mt-1.5 text-[28px] font-bold leading-[1.2] tracking-[-0.025em]"
                style={{ color: "var(--text-primary)" }}
              >
                Log in to Finrest
              </h1>
              <p className="mt-1.5 text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                Check your cashflow, bank card balances, and savings goals.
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
                <label htmlFor="login-email" className="field-label">
                  Email
                </label>
                <input
                  id="login-email"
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
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="text-sm font-bold leading-[1.5]"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Password
                  </label>
                  <Link
                    href="/reset-password"
                    className="text-sm font-bold leading-[1.5] hover:underline"
                    style={{ color: "var(--brand-accent)" }}
                  >
                    Forgot password?
                  </Link>
                </div>
                <PasswordInput
                  id="login-password"
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={setPassword}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full mt-2 min-h-[46px] text-base"
              >
                {submitting ? "Signing in..." : "Log in"}
              </button>
            </form>

            <p className="text-center text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              New to Finrest?{" "}
              <Link
                href="/register"
                className="font-bold hover:underline"
                style={{ color: "var(--brand-accent)" }}
              >
                Create an account
              </Link>
            </p>
          </PageTransition>

          <footer
            className="w-full max-w-[420px] mx-auto pb-1 text-center text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            Finrest never asks for your bank PIN, mobile banking password, CVV, or OTP codes.
          </footer>
        </section>
      </div>
    </main>
  );
}
