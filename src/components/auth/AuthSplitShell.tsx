"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { EyeIcon, EyeOffIcon, FinrestLogo, MoonIcon, SunIcon } from "@/src/components/ui/Icons";
import { PageTransition } from "@/src/components/motion/MotionPrimitives";

interface AuthSplitShellProps {
  children: ReactNode;
  formAriaLabel: string;
}

export function AuthSplitShell({ children, formAriaLabel }: AuthSplitShellProps) {
  const { theme, toggleTheme } = useAppPreferences();
  const isDark = theme === "dark";

  return (
    <main
      id="main-content"
      className="min-h-dvh flex flex-col transition-colors duration-200"
      style={{ backgroundColor: isDark ? "var(--bg-canvas)" : "var(--bg-surface)" }}
    >
      {/* Top Minimal Header with Crisp Full-Width Hairline Divider (matching reference) */}
      <header
        className="w-full border-b transition-colors duration-200"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="w-full max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-3">
          <Link href="/login" aria-label="Finrest home" className="inline-flex items-center">
            <FinrestLogo />
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border transition-colors hover:bg-[var(--bg-subtle)]"
            style={{
              backgroundColor: "transparent",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            {isDark ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          </button>
        </div>
      </header>

      {/* Open Frameless Editorial Form Stage */}
      <section
        aria-label={formAriaLabel}
        className="flex-1 flex flex-col justify-start sm:justify-center px-6 sm:px-8 pt-10 pb-12 sm:py-14"
      >
        <PageTransition className="w-full max-w-[400px] mx-auto">
          {children}
        </PageTransition>
      </section>
    </main>
  );
}

interface AuthUnderlineInputProps {
  id: string;
  label: string;
  type?: "text" | "email" | "password";
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  mono?: boolean;
}

export function AuthUnderlineInput({
  id,
  label,
  type = "text",
  value,
  onChange,
  required,
  minLength,
  autoComplete,
  mono = false,
}: AuthUnderlineInputProps) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const isPassword = type === "password";
  const effectiveType = isPassword ? (revealed ? "text" : "password") : type;
  const isFloating = focused || value.length > 0;

  return (
    <div className="relative">
      <input
        id={id}
        type={effectiveType}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        placeholder=" "
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={`auth-underline-input peer ${isPassword ? "pr-10" : ""} ${
          mono ? "font-mono-account text-sm" : ""
        }`}
      />

      <label
        htmlFor={id}
        className={`pointer-events-none absolute left-0 origin-left transition-all duration-150 ease-out select-none ${
          isFloating
            ? "top-0 text-xs font-medium tracking-[0.01em]"
            : "bottom-2.5 text-[15px] font-normal"
        }`}
        style={{
          color: focused
            ? "var(--brand-accent)"
            : isFloating
              ? "var(--text-secondary)"
              : "var(--text-secondary)",
        }}
      >
        {label}
      </label>

      {isPassword && (
        <button
          type="button"
          onClick={() => setRevealed((prev) => !prev)}
          aria-label={revealed ? "Hide password" : "Show password"}
          className="absolute right-0 bottom-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-subtle)]"
          style={{ color: "var(--text-secondary)" }}
        >
          {revealed ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
        </button>
      )}

      {/* Crisp Hairline Underline + Smooth Focus Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px transition-colors duration-150"
        style={{ backgroundColor: "var(--border-control)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left transition-transform duration-200 ease-out"
        style={{
          backgroundColor: "var(--brand-accent)",
          transform: focused ? "scaleX(1)" : "scaleX(0)",
        }}
      />
    </div>
  );
}

export function GoogleAuthButton({
  label = "Continue with Google",
  mode = "login",
  disabled = false,
}: {
  label?: string;
  mode?: "login" | "register";
  disabled?: boolean;
}) {
  return (
    <a
      href={disabled ? undefined : `/api/auth/google?mode=${mode}`}
      aria-disabled={disabled}
      onClick={(e) => {
        if (disabled) e.preventDefault();
      }}
      className="w-full inline-flex items-center justify-center gap-2.5 rounded-[12px] min-h-[48px] px-4 text-sm font-bold leading-[1.5] border transition-colors hover:bg-[var(--bg-subtle)] active:scale-[0.99]"
      style={{
        backgroundColor: "transparent",
        borderColor: "var(--border-control)",
        color: "var(--text-primary)",
        pointerEvents: disabled ? "none" : undefined,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.12A12 12 0 0 0 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.27a7.2 7.2 0 0 1 0-4.54V6.61H1.28a12 12 0 0 0 0 10.78l4-3.12Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.12C6.23 6.89 8.88 4.78 12 4.78Z"
        />
      </svg>
      <span>{label}</span>
    </a>
  );
}

export function AuthDivider({ label = "or" }: { label?: string }) {
  return (
    <div className="relative flex items-center" aria-hidden="true">
      <div className="flex-1 h-px" style={{ backgroundColor: "var(--border-subtle)" }} />
      <span
        className="px-3 text-xs font-normal"
        style={{ color: "var(--text-tertiary)" }}
      >
        {label}
      </span>
      <div className="flex-1 h-px" style={{ backgroundColor: "var(--border-subtle)" }} />
    </div>
  );
}
