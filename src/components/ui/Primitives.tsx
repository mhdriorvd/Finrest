"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { maskAccountNumber } from "@/src/lib/format/currency";
import { useSmoothScroll } from "@/src/components/motion/SmoothScrollProvider";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AlertIcon, CheckIcon, CloseIcon, CopyIcon } from "./Icons";

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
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
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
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
            initial={{ opacity: 0, y: 20, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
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
                  className="text-[1.08rem] font-bold tracking-[-0.015em] leading-snug"
                  style={{ color: "var(--text-primary)" }}
                >
                  {title}
                </h2>
                {description && (
                  <p className="mt-0.5 text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                    {description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <CloseIcon size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto thin-scroll px-5 sm:px-6 py-4 sm:py-5">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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
      <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
        Tanpa nomor rekening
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
        className="font-mono-account text-xs sm:text-sm font-medium tracking-wide"
        style={{ color: "var(--text-primary)" }}
      >
        {bankName && !compact ? `${bankName} · ` : ""}
        {maskAccountNumber(accountNumber, privacyMode)}
      </span>
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        onClick={handleCopy}
        aria-label={`Salin nomor rekening ${bankName ?? ""}`}
        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors"
        style={{
          backgroundColor: copied ? "var(--status-success-bg)" : "var(--bg-surface-strong)",
          color: copied ? "var(--status-success)" : "var(--text-primary)",
          border: "1px solid var(--border-subtle)",
          boxShadow: "0 1px 4px rgba(11, 21, 38, 0.06)",
        }}
      >
        {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
        <span>{copied ? "Tersalin" : "Salin"}</span>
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
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ backgroundColor: styles.bg, color: styles.fg }}
    >
      {children}
    </span>
  );
}

export function LoadingPanel({ label = "Lagi nyiapin data..." }: { label?: string }) {
  return (
    <div
      className="surface-card rounded-[22px] p-7 text-center"
      role="status"
      aria-live="polite"
    >
      <p className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
        {label}
      </p>
      <div className="mt-4 space-y-2.5">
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
          <p className="text-sm font-semibold" style={{ color: "var(--status-danger)" }}>
            Ups, gagal memuat data
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-primary)" }}>
            {message}
          </p>
          {onRetry && (
            <button type="button" onClick={onRetry} className="btn-secondary mt-3 rounded-full text-sm">
              Coba Lagi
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
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="surface-card rounded-[22px] p-8 text-center">
      <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
        {title}
      </h3>
      <p
        className="mt-2 max-w-md mx-auto text-sm leading-relaxed"
        style={{ color: "var(--text-secondary)" }}
      >
        {description}
      </p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="btn-primary mt-5 rounded-full px-6">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
