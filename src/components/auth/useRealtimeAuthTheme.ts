"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAppPreferences } from "@/src/components/providers/AppProviders";

export type AuthTheme = "light" | "dark";

export function resolveRealtimeTheme(date: Date): AuthTheme {
  const hour = date.getHours();
  return hour >= 6 && hour < 18 ? "light" : "dark";
}

export function resolveRealtimeGreeting(date: Date, theme: AuthTheme, overridden: boolean): string {
  if (overridden) {
    return theme === "dark" ? "Good night" : "Good morning";
  }
  const hour = date.getHours();
  if (hour >= 6 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  if (hour >= 18 && hour < 21) return "Good evening";
  return "Good night";
}

function formatEditorialDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatLiveTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function useRealtimeAuthTheme() {
  const { theme: appTheme } = useAppPreferences();
  const [now, setNow] = useState<Date | null>(null);
  const [overrideTheme, setOverrideTheme] = useState<AuthTheme | null>(null);

  useEffect(() => {
    function syncClock() {
      setNow(new Date());
    }
    syncClock();
    const timer = window.setInterval(syncClock, 15_000);
    const onVisibility = () => {
      if (!document.hidden) syncClock();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const realtimeTheme: AuthTheme = useMemo(
    () => (now ? resolveRealtimeTheme(now) : appTheme),
    [now, appTheme]
  );

  const authTheme: AuthTheme = overrideTheme ?? realtimeTheme;

  // Apply real-time auth theme to <html> while on auth routes,
  // and restore the user's saved in-app theme when navigating away.
  useEffect(() => {
    if (!now) return;
    document.documentElement.setAttribute("data-theme", authTheme);
    const metaColor = authTheme === "dark" ? "#050D1A" : "#023E8A";
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute("content", metaColor));
  }, [now, authTheme, appTheme]);

  useEffect(() => {
    return () => {
      document.documentElement.setAttribute("data-theme", appTheme);
      const metaColor = appTheme === "dark" ? "#050D1A" : "#023E8A";
      document
        .querySelectorAll('meta[name="theme-color"]')
        .forEach((meta) => meta.setAttribute("content", metaColor));
    };
  }, [appTheme]);

  const toggleAuthTheme = useCallback(() => {
    setOverrideTheme((prev) => {
      const current = prev ?? realtimeTheme;
      const next: AuthTheme = current === "dark" ? "light" : "dark";
      return next === realtimeTheme ? null : next;
    });
  }, [realtimeTheme]);

  const greeting = useMemo(() => {
    if (!now) return authTheme === "dark" ? "Good night" : "Good morning";
    return resolveRealtimeGreeting(now, authTheme, overrideTheme !== null);
  }, [now, authTheme, overrideTheme]);

  const dateLabel = useMemo(() => (now ? formatEditorialDate(now) : ""), [now]);
  const timeLabel = useMemo(() => (now ? formatLiveTime(now) : ""), [now]);

  return {
    authTheme,
    isDark: authTheme === "dark",
    isRealtime: overrideTheme === null,
    greeting,
    dateLabel,
    timeLabel,
    toggleAuthTheme,
  };
}
