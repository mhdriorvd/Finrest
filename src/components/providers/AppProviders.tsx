"use client";

import { MotionConfig } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { SmoothScrollProvider } from "@/src/components/motion/SmoothScrollProvider";
import { PwaProvider } from "@/src/components/pwa/PwaProvider";

type Theme = "light" | "dark";

interface AppPreferencesContextValue {
  theme: Theme;
  toggleTheme: () => void;
  privacyMode: boolean;
  setPrivacyMode: (val: boolean) => void;
  togglePrivacyMode: () => void;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

export function AppProviders({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [privacyMode, setPrivacyModeState] = useState(false);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("finrest_theme");
      const initialTheme: Theme =
        savedTheme === "dark" || savedTheme === "light"
          ? savedTheme
          : window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
      setTheme(initialTheme);
      const path = window.location.pathname;
      const isAuthRoute =
        path === "/login" || path === "/register" || path === "/reset-password";
      if (!isAuthRoute) {
        document.documentElement.setAttribute("data-theme", initialTheme);
      }

      const savedPrivacy = localStorage.getItem("finrest_privacy_mode");
      if (savedPrivacy === "1") {
        setPrivacyModeState(true);
      }
    } catch {
      // Ignore storage access restrictions.
    }
  }, []);

  useEffect(() => {
    const metaColor = theme === "dark" ? "#050D1A" : "#023E8A";
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    if (metas.length > 0) {
      metas.forEach((meta) => meta.setAttribute("content", metaColor));
    } else {
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.content = metaColor;
      document.head.appendChild(meta);
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("finrest_theme", next);
      } catch {}
      return next;
    });
  }, []);

  const setPrivacyMode = useCallback((val: boolean) => {
    setPrivacyModeState(val);
    try {
      localStorage.setItem("finrest_privacy_mode", val ? "1" : "0");
    } catch {}
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyModeState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("finrest_privacy_mode", next ? "1" : "0");
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.shiftKey && e.key.toLowerCase() === "p" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
          return;
        }
        e.preventDefault();
        togglePrivacyMode();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePrivacyMode]);

  const value = useMemo(
    () => ({ theme, toggleTheme, privacyMode, setPrivacyMode, togglePrivacyMode }),
    [theme, toggleTheme, privacyMode, setPrivacyMode, togglePrivacyMode]
  );

  return (
    <MotionConfig reducedMotion="user">
      <PwaProvider>
        <SmoothScrollProvider>
          <AppPreferencesContext.Provider value={value}>
            {children}
          </AppPreferencesContext.Provider>
        </SmoothScrollProvider>
      </PwaProvider>
    </MotionConfig>
  );
}

export function useAppPreferences(): AppPreferencesContextValue {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) {
    throw new Error("useAppPreferences must be used within AppProviders.");
  }
  return ctx;
}
