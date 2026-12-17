"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { maskAccountNumber } from "@/src/lib/format/currency";
import { useSmoothScroll } from "@/src/components/motion/SmoothScrollProvider";
import { EASE_IN_EXIT, EASE_OUT_EXPO, MOTION_TIMING } from "@/src/components/motion/motionTokens";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AlertIcon, CheckIcon, ChevronLeftIcon, CloseIcon, CopyIcon } from "./Icons";

export function Modal({
  open,
  title,
  description,
  onClose,
  flush = false,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  /** For content that brings its own padding and scrolling. */
  flush?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { lockScroll, unlockScroll } = useSmoothScroll();

  useEffect(() => {
    if (!open) return;
    lockScroll();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [open, onClose, lockScroll, unlockScroll]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="finrest-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.18 } }}
          exit={{ opacity: 0, transition: { duration: 0.13 } }}
          data-lenis-prevent
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: MOTION_TIMING.modalEnter, ease: EASE_OUT_EXPO },
            }}
            exit={{
              opacity: 0,
              y: 12,
              scale: 0.985,
              transition: { duration: MOTION_TIMING.modalExit, ease: EASE_IN_EXIT },
            }}
            data-lenis-prevent
            className="glass-elevated flex flex-col w-full max-w-lg max-h-[90dvh] overflow-hidden rounded-t-[26px] sm:rounded-[24px]"
            style={{
              boxShadow: "var(--shadow-modal)",
              border: "1px solid var(--border-input)",
            }}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0" aria-hidden="true">
              <span
                className="h-1 w-10 rounded-full"
                style={{ backgroundColor: "var(--border-input-hover)" }}
              />
            </div>
            <div
              className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-4 sm:pt-5 pb-3.5 shrink-0"
              style={{ borderBottom: "1px solid var(--border-subtle)" }}
            >
              <div className="min-w-0">
                <h2
                  id="modal-title"
                  className="text-xl font-bold tracking-[-0.015em] leading-[1.2]"
                  style={{ color: "var(--text-primary)" }}
                >
                  {title}
                </h2>
                {description && (
                  <p className="mt-1 text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                    {description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="tap-target inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <CloseIcon size={16} />
              </button>
            </div>
            <div
              className={
                flush
                  ? "flex min-h-0 flex-1 flex-col pt-4"
                  : "flex-1 overflow-y-auto thin-scroll px-5 sm:px-6 py-4 sm:py-5"
              }
            >
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The top of a page. From `lg` the top bar already shows the title, so only the text stays. */
export function PageHeader({
  title,
  description,
  back,
  children,
}: {
  title: string;
  description: string;
  /** For a page that the menu does not hold. From `lg` the sidebar is always there to leave by. */
  back?: { href: string; label: string };
  /** The page's actions. They stay together: without room beside the title, all go below it. */
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {back && (
        <Link
          href={back.href}
          aria-label={back.label}
          className="tap-target -mx-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-subtle)] lg:hidden"
        >
          <ChevronLeftIcon size={20} />
        </Link>
      )}
      <div className="min-w-0 flex-1 basis-56">
        <h1 className="text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em] lg:sr-only">
          {title}
        </h1>
        <p
          className="mt-0.5 hidden text-sm font-normal leading-[1.5] sm:block lg:mt-0"
          style={{ color: "var(--text-secondary)" }}
        >
          {description}
        </p>
      </div>
      {children && (
        <div className="flex items-center gap-2 whitespace-nowrap max-sm:w-full max-sm:flex-wrap max-sm:[&>button]:flex-auto">
          {children}
        </div>
      )}
    </div>
  );
}

/** One line of a sheet's `dl`: what it is, and its value at the other end. */
export function DetailRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
      <dt className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
        {label}
      </dt>
      <dd className="text-base font-bold leading-[1.5] tabular-nums-idr">{children}</dd>
    </div>
  );
}

export function CopyAccountNumber({
  accountNumber,
  bankName,
  compact = false,
}: {
  accountNumber: string;
  bankName?: string;
  compact?: boolean;
}) {
  const { privacyMode } = useAppPreferences();
  const [copied, setCopied] = useState(false);

  if (!accountNumber.trim()) {
    return (
      <span className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
        No account number
      </span>
    );
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <span
        className="font-mono-account text-sm font-normal leading-[1.5] tracking-wide"
        style={{ color: "var(--text-primary)" }}
      >
        {bankName && !compact ? `${bankName} · ` : ""}
        {maskAccountNumber(accountNumber, privacyMode)}
      </span>
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        onClick={handleCopy}
        aria-label={`Copy account number ${bankName ?? ""}`.trim()}
        className="tap-target inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold leading-[1.5] transition-colors"
        style={{
          backgroundColor: copied ? "var(--status-success-bg)" : "var(--bg-surface-strong)",
          color: copied ? "var(--status-success)" : "var(--text-primary)",
          border: "1px solid var(--border-subtle)",
          boxShadow: "0 1px 4px rgba(11, 21, 38, 0.06)",
        }}
      >
        {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
        <span>{copied ? "Copied" : "Copy"}</span>
      </motion.button>
    </div>
  );
}

export function StatusChip({
  tone,
  children,
}: {
  tone: "success" | "warning" | "danger" | "neutral";
  children: ReactNode;
}) {
  const styles = {
    success: { bg: "var(--status-success-bg)", fg: "var(--status-success)" },
    warning: { bg: "var(--status-warning-bg)", fg: "var(--status-warning)" },
    danger: { bg: "var(--status-danger-bg)", fg: "var(--status-danger)" },
    neutral: { bg: "var(--bg-subtle)", fg: "var(--text-secondary)" },
  }[tone];

  return (
    <span
      className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-bold leading-[1.5]"
      style={{ backgroundColor: styles.bg, color: styles.fg }}
    >
      {children}
    </span>
  );
}

export function LoadingPanel({ label = "Loading data..." }: { label?: string }) {
  return (
    <div
      className="surface-card rounded-[22px] p-7 text-center"
      role="status"
      aria-live="polite"
    >
      <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
        {label}
      </p>
      <div className="mt-4 space-y-2.5 animate-pulse">
        <div className="h-4 w-2/3 mx-auto rounded-full" style={{ backgroundColor: "var(--bg-subtle)" }} />
        <div className="h-4 w-1/2 mx-auto rounded-full" style={{ backgroundColor: "var(--bg-subtle)" }} />
      </div>
    </div>
  );
}

export function ErrorPanel({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="rounded-[22px] p-5"
      role="alert"
      style={{
        backgroundColor: "var(--status-danger-bg)",
      }}
    >
      <div className="flex items-start gap-3">
        <AlertIcon size={20} style={{ color: "var(--status-danger)" }} className="shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="text-base font-bold leading-[1.2]" style={{ color: "var(--status-danger)" }}>
            Could not load data
          </p>
          <p className="mt-1 text-sm font-normal leading-[1.5]" style={{ color: "var(--text-primary)" }}>
            {message}
          </p>
          {onRetry && (
            <button type="button" onClick={onRetry} className="btn-secondary mt-3 rounded-full text-sm">
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <div className="surface-card rounded-[22px] p-8 text-center">
      <h3 className="text-balance text-xl font-bold leading-[1.2]" style={{ color: "var(--text-primary)" }}>
        {title}
      </h3>
      <p
        className="mt-2 max-w-md mx-auto text-sm font-normal leading-[1.5]"
        style={{ color: "var(--text-secondary)" }}
      >
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <button type="button" onClick={onAction} className="btn-primary rounded-full px-6">
            {actionLabel}
          </button>
          {secondaryLabel && onSecondary && (
            <button type="button" onClick={onSecondary} className="btn-secondary rounded-full px-6">
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
