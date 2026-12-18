"use client";

import { motion } from "motion/react";
import { SquishSwitch } from "@/src/components/reactbits";
import type { AuthTheme } from "@/src/components/auth/useRealtimeAuthTheme";
import { FinrestLogo, MoonIcon, SunIcon } from "@/src/components/ui/Icons";

interface AuthScenePanelProps {
  mode: "login" | "register";
  variant?: "desktop" | "mobile";
  theme: AuthTheme;
  greeting: string;
  dateLabel: string;
  timeLabel: string;
  onToggleTheme: () => void;
}

export function AuthScenePanel({
  mode,
  variant = "desktop",
  theme,
  greeting,
  dateLabel,
  timeLabel,
  onToggleTheme,
}: AuthScenePanelProps) {
  const isDark = theme === "dark";
  const title = greeting;
  const dateTimeLabel =
    dateLabel && timeLabel ? `${dateLabel} · ${timeLabel}` : dateLabel || "\u00A0";

  const bottomBg = isDark ? "#07162E" : "#0B1B34";

  if (variant === "mobile") {
    return (
      <section
        aria-label="Finrest scenic header"
        className="relative w-full h-[380px] sm:h-[410px] overflow-hidden select-none"
        style={{ backgroundColor: bottomBg }}
      >
        {/* Crossfading Day / Night Fintech Waterfront Skyline Artwork */}
        <motion.img
          src="/images/auth-day.jpg"
          alt=""
          width={900}
          height={1200}
          fetchPriority="high"
          initial={false}
          animate={{ opacity: isDark ? 0 : 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_12%]"
        />
        <motion.img
          src="/images/auth-night.jpg"
          alt=""
          width={900}
          height={1200}
          fetchPriority="high"
          initial={false}
          animate={{ opacity: isDark ? 1 : 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_12%]"
        />

        {/* Seamless Bottom Fade into Midnight Form Canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 z-[2]"
          style={{
            background: `linear-gradient(to top, ${bottomBg} 12%, transparent 100%)`,
          }}
        />

        {/* Open-Sky Header Overlay (matching reference upper-sky composition) */}
        <div className="relative z-10 px-5 pt-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center">
              <FinrestLogo />
            </div>

            {/* Interactive Day / Night Switch */}
            <div
              className="inline-flex items-center gap-2 rounded-full px-2.5 py-1.5 backdrop-blur-md border"
              style={{
                backgroundColor: isDark
                  ? "rgba(7, 22, 46, 0.62)"
                  : "rgba(255, 255, 255, 0.78)",
                borderColor: isDark
                  ? "rgba(144, 224, 239, 0.24)"
                  : "rgba(2, 62, 138, 0.12)",
              }}
            >
              <SunIcon size={14} style={{ color: isDark ? "#7394B6" : "#023E8A" }} />
              <SquishSwitch
                checked={isDark}
                onChange={() => onToggleTheme()}
                width={38}
                height={22}
                trackColor="#BFD8EA"
                trackOnColor="#0077B6"
                thumbColor="#FFFFFF"
                thumbOnColor="#FFFFFF"
                ariaLabel={isDark ? "Switch to day theme" : "Switch to night theme"}
              />
              <MoonIcon size={14} style={{ color: isDark ? "#90E0EF" : "#4A6582" }} />
            </div>
          </div>

          {/* Crisp Editorial Greeting in Open Sky */}
          <div>
            <h1
              className="text-[length:var(--type-title)] font-bold tracking-[-0.025em] leading-[1.2] transition-colors duration-300"
              style={{ color: isDark ? "#FFFFFF" : "#041B36" }}
            >
              {title}
            </h1>
            <p
              className="mt-1 text-sm font-normal leading-[1.5] tabular-nums-idr transition-colors duration-300"
              style={{ color: isDark ? "#D6EAFA" : "#1F3B57" }}
            >
              {dateTimeLabel}
            </p>
          </div>
        </div>
      </section>
    );
  }

  // Desktop Full-Height Scenic Artwork Panel
  return (
    <section
      aria-label="Finrest day and night showcase"
      className="relative h-full min-h-[640px] w-full overflow-hidden rounded-[24px] border flex flex-col justify-between p-8 xl:p-10 select-none"
      style={{
        backgroundColor: bottomBg,
        borderColor: isDark ? "rgba(144, 224, 239, 0.18)" : "rgba(2, 62, 138, 0.12)",
      }}
    >
      {/* Crossfading Day / Night Fintech Waterfront Skyline Artwork */}
      <motion.img
        src="/images/auth-day.jpg"
        alt=""
        width={900}
        height={1200}
        fetchPriority="high"
        initial={false}
        animate={{ opacity: isDark ? 0 : 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_42%]"
      />
      <motion.img
        src="/images/auth-night.jpg"
        alt=""
        width={900}
        height={1200}
        fetchPriority="high"
        initial={false}
        animate={{ opacity: isDark ? 1 : 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_42%]"
      />

      {/* Top Row: Brand Mark + Interactive Day / Night Switch */}
      <div className="relative z-10 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <FinrestLogo />

          <div
            className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 backdrop-blur-md border"
            style={{
              backgroundColor: isDark
                ? "rgba(7, 22, 46, 0.62)"
                : "rgba(255, 255, 255, 0.84)",
              borderColor: isDark
                ? "rgba(144, 224, 239, 0.24)"
                : "rgba(2, 62, 138, 0.1)",
            }}
          >
            <SunIcon size={14} style={{ color: isDark ? "#7394B6" : "#023E8A" }} />
            <SquishSwitch
              checked={isDark}
              onChange={() => onToggleTheme()}
              width={40}
              height={22}
              trackColor="#BFD8EA"
              trackOnColor="#0077B6"
              thumbColor="#FFFFFF"
              thumbOnColor="#FFFFFF"
              ariaLabel={isDark ? "Switch to day theme" : "Switch to night theme"}
            />
            <MoonIcon size={14} style={{ color: isDark ? "#90E0EF" : "#4A6582" }} />
          </div>
        </div>

        {/* Open-Sky Greeting + Live Date */}
        <div className="max-w-md">
          <h2
            className="text-[length:var(--type-title)] font-bold tracking-[-0.025em] leading-[1.2] transition-colors duration-300"
            style={{ color: isDark ? "#FFFFFF" : "#041B36" }}
          >
            {title}
          </h2>
          <p
            className="mt-1.5 text-sm font-normal leading-[1.5] tabular-nums-idr transition-colors duration-300"
            style={{ color: isDark ? "#D6EAFA" : "#1F3B57" }}
          >
            {dateTimeLabel}
          </p>
        </div>

        {/* Floating Daylight Snapshot Card (echoing reference floating card over upper sky) */}
        <div
          className="max-w-sm rounded-[18px] px-4 py-3.5 backdrop-blur-md border transition-colors duration-300"
          style={{
            backgroundColor: isDark
              ? "rgba(10, 26, 52, 0.72)"
              : "rgba(255, 255, 255, 0.9)",
            borderColor: isDark
              ? "rgba(144, 224, 239, 0.18)"
              : "rgba(255, 255, 255, 0.9)",
            boxShadow: isDark
              ? "0 14px 32px -12px rgba(0, 0, 0, 0.55)"
              : "0 14px 32px -14px rgba(4, 27, 54, 0.18)",
          }}
        >
          <div className="flex items-center justify-between gap-2 text-sm font-bold leading-[1.5]">
            <span className="inline-flex items-center gap-1.5" style={{ color: isDark ? "#90E0EF" : "#005A8D" }}>
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: isDark ? "#90E0EF" : "#0077B6" }}
                aria-hidden="true"
              />
              {mode === "login" ? "Multi-bank overview" : "Ready in minutes"}
            </span>
            <span className="font-normal" style={{ color: isDark ? "#A8C6E0" : "#3E546C" }}>
              1-to-1 accounts
            </span>
          </div>
          <p
            className="mt-1 text-base font-bold leading-[1.2]"
            style={{ color: isDark ? "#F0F8FF" : "#041B36" }}
          >
            {mode === "login"
              ? "Cashflow, debt payoff, and dedicated savings"
              : "24 starter categories and private D1 storage"}
          </p>
        </div>
      </div>

      {/* Bottom Valley Card (echoing reference dark midnight bottom cards) */}
      <div className="relative z-10 mt-auto pt-8 space-y-3">
        <p className="text-base font-bold leading-[1.2] text-white/95 tracking-tight">
          {mode === "login" ? "Everything organized by account" : "Built for calm daily finances"}
        </p>

        <div
          className="rounded-[18px] p-4 backdrop-blur-md border border-white/14 flex items-center justify-between gap-4 text-white"
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.08)",
          }}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-sm font-bold leading-[1.2] text-white"
              style={{
                background: "linear-gradient(135deg, #023E8A 0%, #0077B6 55%, #0096C7 100%)",
              }}
              aria-hidden="true"
            >
              1:1
            </span>
            <div className="min-w-0">
              <p className="text-base font-bold leading-[1.2] text-white truncate">Finrest Payday Split</p>
              <p className="text-sm font-normal leading-[1.5] text-white/85 truncate">
                Separate spending, debt installments, and emergency reserves
              </p>
            </div>
          </div>

          <span className="shrink-0 inline-flex items-center" aria-hidden="true">
            <span className="h-4 w-4 rounded-full bg-white/30" />
            <span className="-ml-1.5 h-4 w-4 rounded-full bg-[#90E0EF]/90" />
          </span>
        </div>
      </div>
    </section>
  );
}
