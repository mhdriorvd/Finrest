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
import {
  AVAILABLE_CURRENCIES,
  AVAILABLE_LANGUAGES,
  DEFAULT_AMOUNT_DISPLAY,
  setActiveCurrency,
  setActiveLanguage,
  setAmountDisplay as applyAmountDisplay,
  type AmountDisplay,
  type SupportedCurrency,
  type SupportedLanguage,
} from "@/src/lib/format/currency";
import { SmoothScrollProvider } from "@/src/components/motion/SmoothScrollProvider";
import { PwaProvider } from "@/src/components/pwa/PwaProvider";
import { FeedbackProvider } from "@/src/components/ui/Feedback";

type Theme = "light" | "dark";

interface AppPreferencesContextValue {
  theme: Theme;
  toggleTheme: () => void;
  privacyMode: boolean;
  setPrivacyMode: (val: boolean) => void;
  togglePrivacyMode: () => void;
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  currency: SupportedCurrency;
  setCurrency: (code: SupportedCurrency) => void;
  /** Show Rp and Shorten thousands to K, kept on this device. */
  amountDisplay: AmountDisplay;
  setAmountDisplay: (next: AmountDisplay) => void;
}

const SHOW_RP_KEY = "finrest_show_rp";
const THOUSANDS_K_KEY = "finrest_thousands_k";

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

export function AppProviders({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [privacyMode, setPrivacyModeState] = useState(false);
  const [language, setLanguageState] = useState<SupportedLanguage>("en");
  const [currency, setCurrencyState] = useState<SupportedCurrency>("IDR");
  const [amountDisplay, setAmountDisplayState] = useState<AmountDisplay>(DEFAULT_AMOUNT_DISPLAY);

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
      document.documentElement.setAttribute("data-theme", initialTheme);

      const savedPrivacy = localStorage.getItem("finrest_privacy_mode");
      if (savedPrivacy === "1") {
        setPrivacyModeState(true);
      }

      const savedLang = localStorage.getItem("finrest_language") as SupportedLanguage | null;
      if (savedLang && AVAILABLE_LANGUAGES.includes(savedLang)) {
        setActiveLanguage(savedLang);
        setLanguageState(savedLang);
        document.documentElement.lang = savedLang;
      }

      const savedCur = localStorage.getItem("finrest_currency") as SupportedCurrency | null;
      if (savedCur && AVAILABLE_CURRENCIES.includes(savedCur)) {
        setActiveCurrency(savedCur);
        setCurrencyState(savedCur);
      }

      const savedDisplay: AmountDisplay = {
        showRp: localStorage.getItem(SHOW_RP_KEY) !== "0",
        thousandsK: localStorage.getItem(THOUSANDS_K_KEY) === "1",
      };
      applyAmountDisplay(savedDisplay);
      setAmountDisplayState(savedDisplay);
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

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    setActiveLanguage(lang);
    setLanguageState(lang);
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("finrest_language", lang);
    } catch {}
  }, []);

  const setCurrency = useCallback((code: SupportedCurrency) => {
    setActiveCurrency(code);
    setCurrencyState(code);
    try {
      localStorage.setItem("finrest_currency", code);
    } catch {}
  }, []);

  const setAmountDisplay = useCallback((next: AmountDisplay) => {
    // The formatters read it while the pages render again, so it goes in first.
    applyAmountDisplay(next);
    setAmountDisplayState(next);
    try {
      localStorage.setItem(SHOW_RP_KEY, next.showRp ? "1" : "0");
      localStorage.setItem(THOUSANDS_K_KEY, next.thousandsK ? "1" : "0");
    } catch {}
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
    () => ({
      theme,
      toggleTheme,
      privacyMode,
      setPrivacyMode,
      togglePrivacyMode,
      language,
      setLanguage,
      currency,
      setCurrency,
      amountDisplay,
      setAmountDisplay,
    }),
    [
      theme,
      toggleTheme,
      privacyMode,
      setPrivacyMode,
      togglePrivacyMode,
      language,
      setLanguage,
      currency,
      setCurrency,
      amountDisplay,
      setAmountDisplay,
    ]
  );

  return (
    <MotionConfig reducedMotion="user">
      <PwaProvider>
        <SmoothScrollProvider>
          <AppPreferencesContext.Provider value={value}>
            <FeedbackProvider>{children}</FeedbackProvider>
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
