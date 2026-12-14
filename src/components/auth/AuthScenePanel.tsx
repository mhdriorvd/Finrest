"use client";

import { useMemo } from "react";
import { motion } from "motion/react";
import { SquishSwitch } from "@/src/components/reactbits";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { FinrestLogo, MoonIcon, SunIcon } from "@/src/components/ui/Icons";

interface AuthScenePanelProps {
  mode: "login" | "register";
  variant?: "desktop" | "mobile";
}

function formatEditorialDate(): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export function AuthScenePanel({ mode, variant = "desktop" }: AuthScenePanelProps) {
  const { theme, toggleTheme } = useAppPreferences();
  const isDark = theme === "dark";
  const dateLabel = useMemo(() => formatEditorialDate(), []);

  const title =
    mode === "login"
      ? isDark
        ? "Good night"
        : "Good morning"
      : isDark
        ? "Start fresh tonight"
        : "Good morning";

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
                onChange={() => toggleTheme()}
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
              className="text-[1.65rem] font-extrabold tracking-[-0.025em] leading-tight transition-colors duration-300"
              style={{ color: isDark ? "#FFFFFF" : "#041B36" }}
            >
              {title}
            </h1>
            <p
              className="mt-0.5 text-xs font-medium transition-colors duration-300"
              style={{ color: isDark ? "rgba(226, 240, 252, 0.82)" : "#2E4B68" }}
            >
              {dateLabel}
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
              onChange={() => toggleTheme()}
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
            className="text-[2.15rem] xl:text-[2.45rem] font-extrabold tracking-[-0.03em] leading-[1.12] transition-colors duration-300"
            style={{ color: isDark ? "#FFFFFF" : "#041B36" }}
          >
            {title}
          </h2>
          <p
            className="mt-1.5 text-sm font-medium transition-colors duration-300"
            style={{ color: isDark ? "rgba(226, 240, 252, 0.82)" : "#2E4B68" }}
          >
            {dateLabel}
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
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5" style={{ color: isDark ? "#90E0EF" : "#006BA6" }}>
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: isDark ? "#90E0EF" : "#0077B6" }}
                aria-hidden="true"
              />
              {mode === "login" ? "Multi-bank overview" : "Ready in minutes"}
            </span>
            <span style={{ color: isDark ? "#90B4CE" : "#4A6582" }}>1-to-1 accounts</span>
          </div>
          <p
            className="mt-1 text-sm font-bold"
            style={{ color: isDark ? "#F0F8FF" : "#041B36" }}
          >
            {mode === "login"
              ? "Cashflow, debt payoff, and dedicated savings"
              : "19 starter categories and private D1 storage"}
          </p>
        </div>
      </div>

      {/* Bottom Valley Card (echoing reference dark midnight bottom cards) */}
      <div className="relative z-10 mt-auto pt-8 space-y-3">
        <p className="text-sm font-bold text-white/95 tracking-tight">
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
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-xs font-extrabold text-white"
              style={{
                background: "linear-gradient(135deg, #023E8A 0%, #0077B6 55%, #0096C7 100%)",
              }}
              aria-hidden="true"
            >
              1:1
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">Finrest Payday Split</p>
              <p className="text-xs text-white/75 truncate">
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
