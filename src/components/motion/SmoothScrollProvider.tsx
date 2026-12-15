"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";

interface SmoothScrollContextValue {
  lockScroll: () => void;
  unlockScroll: () => void;
  scrollToTop: (immediate?: boolean) => void;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue>({
  lockScroll: () => {},
  unlockScroll: () => {},
  scrollToTop: () => {},
});

gsap.registerPlugin(ScrollTrigger);

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);
  const lockCountRef = useRef(0);
  const savedOverflowRef = useRef<{ bodyOverflow: string; bodyTouchAction: string } | null>(null);

  const applyNativeLock = useCallback(() => {
    if (savedOverflowRef.current === null) {
      savedOverflowRef.current = {
        bodyOverflow: document.body.style.overflow,
        bodyTouchAction: document.body.style.touchAction,
      };
    }
    // Avoid mutating documentElement.overflow so iOS/Android PWA fixed navbars never detach
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
  }, []);

  const releaseNativeLock = useCallback(() => {
    if (savedOverflowRef.current !== null) {
      document.body.style.overflow = savedOverflowRef.current.bodyOverflow;
      document.body.style.touchAction = savedOverflowRef.current.bodyTouchAction;
      savedOverflowRef.current = null;
    }
  }, []);

  const lockScroll = useCallback(() => {
    lockCountRef.current += 1;
    if (lenisRef.current) {
      lenisRef.current.stop();
    } else if (typeof document !== "undefined") {
      applyNativeLock();
    }
  }, [applyNativeLock]);

  const unlockScroll = useCallback(() => {
    lockCountRef.current = Math.max(0, lockCountRef.current - 1);
    if (lockCountRef.current === 0) {
      if (lenisRef.current) {
        lenisRef.current.start();
      }
      if (typeof document !== "undefined") {
        releaseNativeLock();
      }
    }
  }, [releaseNativeLock]);

  const scrollToTop = useCallback((immediate = false) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate });
    } else if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: immediate ? "auto" : "smooth" });
    }
  }, []);

  useEffect(() => {
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktopMq = window.matchMedia("(min-width: 1024px) and (pointer: fine)");

    let currentLenis: Lenis | null = null;
    let onTick: ((time: number) => void) | null = null;

    const teardown = () => {
      if (onTick) {
        gsap.ticker.remove(onTick);
        onTick = null;
      }
      if (currentLenis) {
        currentLenis.off("scroll", ScrollTrigger.update);
        currentLenis.destroy();
        currentLenis = null;
        lenisRef.current = null;
      }
    };

    const syncEngine = () => {
      const shouldEnableLenis = !reducedMq.matches && desktopMq.matches;

      if (!shouldEnableLenis) {
        teardown();
        if (lockCountRef.current > 0) {
          applyNativeLock();
        }
        return;
      }

      if (currentLenis) {
        return;
      }

      releaseNativeLock();

      const lenis = new Lenis({
        lerp: 0.1,
        wheelMultiplier: 0.95,
        smoothWheel: true,
        syncTouch: false,
        prevent: (node) => Boolean(node.closest("[data-lenis-prevent]")),
      });

      currentLenis = lenis;
      lenisRef.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);

      onTick = (time: number) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(onTick);
      gsap.ticker.lagSmoothing(0);

      if (lockCountRef.current > 0) {
        lenis.stop();
      }
    };

    syncEngine();

    reducedMq.addEventListener("change", syncEngine);
    desktopMq.addEventListener("change", syncEngine);

    // Recalculate ScrollTrigger positions cleanly whenever async API content expands page height.
    let refreshTimer = 0;
    let lastHeight = document.body.scrollHeight;
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            const nextHeight = document.body.scrollHeight;
            if (Math.abs(nextHeight - lastHeight) < 8) return;
            lastHeight = nextHeight;
            window.clearTimeout(refreshTimer);
            refreshTimer = window.setTimeout(() => {
              ScrollTrigger.refresh();
            }, 120);
          })
        : null;

    resizeObserver?.observe(document.body);

    return () => {
      reducedMq.removeEventListener("change", syncEngine);
      desktopMq.removeEventListener("change", syncEngine);
      window.clearTimeout(refreshTimer);
      resizeObserver?.disconnect();
      teardown();
      releaseNativeLock();
    };
  }, [applyNativeLock, releaseNativeLock]);

  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [pathname]);

  const value = useMemo(
    () => ({ lockScroll, unlockScroll, scrollToTop }),
    [lockScroll, unlockScroll, scrollToTop]
  );

  return (
    <SmoothScrollContext.Provider value={value}>{children}</SmoothScrollContext.Provider>
  );
}

export function useSmoothScroll(): SmoothScrollContextValue {
  return useContext(SmoothScrollContext);
}
