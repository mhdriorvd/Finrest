"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  AuthDivider,
  AuthSplitShell,
  AuthUnderlineInput,
  GoogleAuthButton,
} from "@/src/components/auth/AuthSplitShell";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google Sign-In belum dikonfigurasi. Tambahkan GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di environment Cloudflare Workers.",
  google_denied: "Google Sign-In dibatalkan.",
  google_state_invalid: "Sesi Google Sign-In kedaluwarsa. Silakan coba lagi.",
  google_unverified_email: "Email akun Google belum terverifikasi.",
  google_failed: "Gagal mendaftar dengan Google. Silakan coba lagi.",
};

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthErrorCode = searchParams.get("error");
  const oauthErrorMessage = oauthErrorCode
    ? (OAUTH_ERROR_MESSAGES[oauthErrorCode] ?? OAUTH_ERROR_MESSAGES.google_failed)
    : null;

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const visibleError = error ?? oauthErrorMessage;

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

  return (
    <AuthSplitShell formAriaLabel="Create account form">
      <div>
        <div>
          <h1
            className="text-[30px] font-bold leading-[1.15] tracking-[-0.03em]"
            style={{ color: "var(--text-primary)" }}
          >
            Create account
          </h1>
          <p
            className="mt-2.5 text-[15px] font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            Start organizing your accounts in minutes
          </p>
        </div>

        {visibleError && (
          <div
            role="alert"
            className="mt-6 rounded-[12px] p-3.5 text-sm font-bold leading-[1.5]"
            style={{
              backgroundColor: "var(--status-danger-bg)",
              color: "var(--status-danger)",
            }}
          >
            {visibleError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-10 space-y-7">
          <AuthUnderlineInput
            id="reg-name"
            label="Display name"
            type="text"
            required
            minLength={2}
            autoComplete="name"
            value={displayName}
            onChange={setDisplayName}
          />

          <AuthUnderlineInput
            id="reg-email"
            label="E-mail"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={setEmail}
          />

          <AuthUnderlineInput
            id="reg-password"
            label="Password (min. 8 characters)"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
          />

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full min-h-[48px] text-base"
            >
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </div>
        </form>

        <div className="mt-6 space-y-5">
          <AuthDivider label="or" />

          <GoogleAuthButton label="Continue with Google" mode="register" disabled={submitting} />

          <p
            className="text-center text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-bold hover:underline"
              style={{ color: "var(--brand-accent)" }}
            >
              Log in
            </Link>
          </p>
        </div>
      </div>
    </AuthSplitShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={<AuthSplitShell formAriaLabel="Create account form">{null}</AuthSplitShell>}
    >
      <RegisterFormContent />
    </Suspense>
  );
}
