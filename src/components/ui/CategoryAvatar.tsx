"use client";

import type { SVGProps } from "react";
import { getCategoryIcon } from "@/src/lib/format/category";
import { categoryColor } from "@/src/lib/format/category-color";
import { BankLogoMark } from "./BankLogos";

/** Money that only moves has no category, so it gets a drawn icon instead of an emoji. */
function FlowGlyph({ type, ...props }: { type: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {type === "transfer" ? (
        <>
          <path d="M4.5 8.5h14.5" />
          <path d="M15 5l4 3.5-4 3.5" />
          <path d="M19.5 15.5H5" />
          <path d="M9 12l-4 3.5 4 3.5" />
        </>
      ) : (
        <>
          <path d="M12 3.5l7 3.2V12c0 4.2-2.8 7.4-7 8.5-4.2-1.1-7-4.3-7-8.5V6.7l7-3.2z" />
          <path d="M9.2 12.2l2 2 3.8-4" />
        </>
      )}
    </svg>
  );
}

export function CategoryAvatar({
  name,
  type,
  icon,
  size = "md",
  neutral = false,
}: {
  name: string;
  type?: string;
  icon?: string | null;
  size?: "xs" | "sm" | "md";
  /** One quiet circle colour, for long lists where a colour per category is noise. */
  neutral?: boolean;
}) {
  const color = categoryColor(name, type);
  const boxClass =
    size === "xs"
      ? "h-7 w-7 rounded-[8px]"
      : size === "sm"
        ? "h-10 w-10 rounded-full"
        : "h-11 w-11 rounded-full";
  const iconSize = size === "xs" ? 14 : size === "sm" ? 17 : 19;
  const moves = type === "transfer" || type === "saving_contribution";
  const emojiTextClass =
    size === "xs"
      ? "text-base leading-[1.2]"
      : size === "sm"
        ? "text-xl leading-[1.2]"
        : "text-xl leading-[1.2]";

  return (
    <span
      className={`${boxClass} shrink-0 inline-flex items-center justify-center`}
      style={
        neutral
          ? { backgroundColor: "var(--bg-subtle)", color: "var(--text-secondary)" }
          : {
              backgroundColor: `color-mix(in srgb, ${color} var(--cat-tint), transparent)`,
              color,
            }
      }
      aria-hidden="true"
    >
      {moves ? (
        <FlowGlyph type={type} width={iconSize} height={iconSize} />
      ) : (
        <span className={`select-none ${emojiTextClass}`} role="img" aria-hidden="true">
          {getCategoryIcon(name, icon, type)}
        </span>
      )}
    </span>
  );
}

export function CategoryEmojiIcon({
  name,
  type,
  icon,
  size = "md",
}: {
  name: string;
  type?: string;
  icon?: string | null;
  size?: "sm" | "md";
}) {
  const emoji = getCategoryIcon(name, icon, type);
  return (
    <span
      className={`shrink-0 inline-flex items-center justify-center select-none ${
        size === "sm" ? "h-6 w-6 text-base leading-[1.2]" : "h-7 w-7 text-xl leading-[1.2]"
      }`}
      aria-hidden="true"
    >
      {emoji}
    </span>
  );
}

export function BankMonogramBadge({
  bankName,
  color = "#023E8A",
  size = "md",
}: {
  bankName: string;
  color?: string;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  return <BankLogoMark bankName={bankName} fallbackColor={color} size={size} />;
}
