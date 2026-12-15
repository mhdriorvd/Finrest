"use client";

import type { CSSProperties } from "react";
import { getInitials } from "@/src/lib/format/currency";

const AVATAR_SIZES = {
  xs: { px: 28, box: "h-7 w-7", text: "text-sm leading-[1.2]" },
  sm: { px: 32, box: "h-8 w-8", text: "text-sm leading-[1.2]" },
  md: { px: 36, box: "h-8 w-8 sm:h-9 sm:w-9", text: "text-sm leading-[1.2]" },
  lg: { px: 40, box: "h-10 w-10", text: "text-sm leading-[1.2]" },
  xl: { px: 68, box: "h-[68px] w-[68px]", text: "text-xl leading-[1.2]" },
} as const;

export function UserAvatar({
  displayName,
  avatarUrl,
  size = "md",
  className = "",
  style,
}: {
  displayName: string;
  avatarUrl?: string | null;
  size?: keyof typeof AVATAR_SIZES;
  className?: string;
  style?: CSSProperties;
}) {
  const spec = AVATAR_SIZES[size];

  if (avatarUrl) {
    return (
      <span
        className={`inline-flex shrink-0 overflow-hidden rounded-full ${spec.box} ${className}`}
        style={{
          backgroundColor: "var(--bg-subtle)",
          border: "1px solid var(--border-control)",
          ...style,
        }}
      >
        <img
          src={avatarUrl}
          alt={`${displayName} profile photo`}
          width={spec.px}
          height={spec.px}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white select-none ${spec.box} ${spec.text} ${className}`}
      style={{
        background: "linear-gradient(135deg, #023E8A 0%, #0077B6 100%)",
        ...style,
      }}
      aria-hidden="true"
    >
      {getInitials(displayName)}
    </span>
  );
}
