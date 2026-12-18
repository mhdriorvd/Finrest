"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { ApiError, apiRequest } from "@/src/lib/api/client";
import type { AuthUser } from "@/src/modules/auth/service";
import { ChevronRightIcon } from "@/src/components/ui/Icons";

/** A message for the user. Anything but a refusal by the server means it was not reached. */
export function explain(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "That did not work. Check your connection and try again.";
}

export type ProfileChange = Partial<
  Pick<AuthUser, "displayName" | "avatarUrl" | "dependentStatus" | "emergencyMonthsTarget">
>;

/**
 * Saves part of the profile. The server takes all of it, so the rest goes as it is saved, and
 * the top bar hears about the change.
 */
export async function saveProfile(user: AuthUser, change: ProfileChange): Promise<AuthUser> {
  const next = { ...user, ...change };
  const { user: saved } = await apiRequest<{ user: AuthUser }>("/api/auth/me", {
    method: "PATCH",
    body: JSON.stringify({
      displayName: next.displayName,
      paydayDate: next.paydayDate,
      dependentStatus: next.dependentStatus,
      emergencyMonthsTarget: next.emergencyMonthsTarget,
      privacyModeDefault: next.privacyModeDefault,
      avatarUrl: next.avatarUrl,
    }),
  });
  window.dispatchEvent(new CustomEvent<AuthUser>("finrest:user-updated", { detail: saved }));
  return saved;
}

export const SHEET_ACTIONS = "mt-5 flex justify-end gap-2.5";

/** One close for a sheet's whole life, which does nothing while it is still saving. */
export function useGuardedClose(onClose: () => void, busy: boolean): () => void {
  const busyRef = useRef(busy);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);
  return useCallback(() => {
    if (!busyRef.current) onClose();
  }, [onClose]);
}

const ROW =
  "-mx-2.5 flex min-h-[56px] w-[calc(100%+1.25rem)] items-center gap-3 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)] disabled:opacity-60";

export function SettingsCard({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="bento-card px-5 pb-3 pt-3.5">
      <div className="mb-1 flex min-h-[44px] items-center">
        <h2 id={id} className="text-xl font-bold leading-[1.2] tracking-tight">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

function RowText({
  title,
  detail,
  wrap = false,
}: {
  title: string;
  detail?: string;
  /** For a line that tells how to do something: cut short, it would say nothing. */
  wrap?: boolean;
}) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-base font-bold leading-[1.5]">{title}</span>
      {detail && (
        <span
          className={`block text-sm font-normal leading-[1.5] ${wrap ? "" : "truncate"}`}
          style={{ color: "var(--text-secondary)" }}
        >
          {detail}
        </span>
      )}
    </span>
  );
}

const chevron = (
  <ChevronRightIcon size={18} className="shrink-0" style={{ color: "var(--text-secondary)" }} />
);

/** A row that opens a sheet, or that does something after asking. */
export function SettingsRow({
  title,
  detail,
  lead,
  danger = false,
  disabled = false,
  onClick,
}: {
  title: string;
  detail?: string;
  lead?: ReactNode;
  /** Red, without the arrow: it does not lead anywhere, it asks first. */
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className={ROW}
        style={danger ? { color: "var(--status-danger)" } : undefined}
      >
        {lead}
        <RowText title={title} detail={detail} />
        {!danger && chevron}
      </button>
    </li>
  );
}

export function SettingsLinkRow({ href, title }: { href: string; title: string }) {
  return (
    <li>
      <Link href={href} className={ROW}>
        <RowText title={title} />
        {chevron}
      </Link>
    </li>
  );
}

/** A row whose action is a button of its own, such as Install. */
export function SettingsActionRow({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string;
  children?: ReactNode;
}) {
  return (
    <li className="flex min-h-[56px] items-center gap-3 py-2">
      <RowText title={title} detail={detail} wrap />
      {children}
    </li>
  );
}
