"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { formatIDR, formatSignedIDR, getAmountDisplay } from "@/src/lib/format/currency";
import { DecryptedText } from "@/src/components/reactbits";
import { GSAP_BLUR_DEFAULTS } from "./motionTokens";

import { useAppPreferences } from "@/src/components/providers/AppProviders";

gsap.registerPlugin(ScrollTrigger);

function isReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function splitIdrParts(formatted: string): { prefix: string; numeric: string; suffix: string } {
  // "1.500 K": the K stays still while the digits change.
  const thousands = /^(.*?)([\s\u00A0]K)$/.exec(formatted);
  if (thousands) {
    const { prefix, numeric } = splitIdrParts(thousands[1]);
    return { prefix, numeric, suffix: "\u00A0K" };
  }
  // Handle prefix symbols (Rp, $, S$, RM, €) with optional +/- sign
  const prefixMatch = /^([+\-−]?(?:Rp|S\$|RM|\$|€)[\s\u00A0]*)(.*)$/.exec(formatted);
  if (prefixMatch) {
    const rawPrefix = prefixMatch[1].replace(/\s+$/, "");
    const hasSpace = /[\s\u00A0]$/.test(prefixMatch[1]);
    return {
      prefix: hasSpace ? `${rawPrefix}\u00A0` : rawPrefix,
      numeric: prefixMatch[2],
      suffix: "",
    };
  }
  // Handle trailing symbol (e.g. German EUR format: "1.000 €")
  const suffixMatch = /^([+\-−]?)(.*?)([\s\u00A0]*€)$/.exec(formatted);
  if (suffixMatch) {
    return {
      prefix: suffixMatch[1],
      numeric: suffixMatch[2],
      suffix: suffixMatch[3],
    };
  }
  return { prefix: "", numeric: formatted, suffix: "" };
}

export function AnimatedIDR({
  value,
  privacyMode = false,
  signed = false,
  className,
  style,
}: {
  value: number;
  privacyMode?: boolean;
  signed?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  // Subscribe to currency preference so AnimatedIDR re-formats immediately on currency switch
  useAppPreferences();
  const safeTarget = Number.isFinite(value) ? Math.round(value) : 0;
  const [displayValue, setDisplayValue] = useState(safeTarget);
  const [decryptCycle, setDecryptCycle] = useState(0);
  const [decrypting, setDecrypting] = useState(false);
  const currentRef = useRef({ val: 0 });
  const hasAnimatedRef = useRef(false);
  const prevPrivacyRef = useRef(privacyMode);

  useEffect(() => {
    const privacyChanged = prevPrivacyRef.current !== privacyMode;
    prevPrivacyRef.current = privacyMode;

    if (privacyChanged && !isReducedMotion()) {
      currentRef.current.val = safeTarget;
      setDisplayValue(safeTarget);
      hasAnimatedRef.current = true;
      setDecryptCycle((c) => c + 1);
      setDecrypting(true);
      const timer = window.setTimeout(() => setDecrypting(false), 420);
      return () => window.clearTimeout(timer);
    }

    if (privacyMode || isReducedMotion()) {
      currentRef.current.val = safeTarget;
      setDisplayValue(safeTarget);
      hasAnimatedRef.current = true;
      return;
    }

    const fromVal = hasAnimatedRef.current ? currentRef.current.val : 0;
    currentRef.current.val = fromVal;
    hasAnimatedRef.current = true;

    const tween = gsap.to(currentRef.current, {
      val: safeTarget,
      duration: 0.58,
      ease: "power3.out",
      onUpdate: () => {
        const val = currentRef.current.val;
        // In thousands the count runs in whole thousands; the last step lands on the exact amount.
        setDisplayValue(
          getAmountDisplay().thousandsK ? Math.round(val / 1000) * 1000 : Math.round(val)
        );
      },
      onComplete: () => {
        setDisplayValue(safeTarget);
      },
    });

    return () => {
      tween.kill();
    };
  }, [safeTarget, privacyMode]);

  const text = signed
    ? formatSignedIDR(displayValue, privacyMode)
    : formatIDR(displayValue, privacyMode);

  if (decrypting) {
    const finalText = signed
      ? formatSignedIDR(safeTarget, privacyMode)
      : formatIDR(safeTarget, privacyMode);
    const { prefix, numeric, suffix } = splitIdrParts(finalText);
    return (
      <span className={className} style={style}>
        {prefix && <span>{prefix}</span>}
        <DecryptedText
          key={`idr-pv-${decryptCycle}`}
          text={numeric}
          animateOn="view"
          speed={24}
          maxIterations={7}
          sequential={false}
          characters="0123456789.•,"
          scrambleColor="currentColor"
        />
        {suffix && <span>{suffix}</span>}
      </span>
    );
  }

  const { prefix, numeric, suffix } = splitIdrParts(text);
  return (
    <span className={className} style={style}>
      {prefix}
      {numeric}
      {suffix}
    </span>
  );
}

/**
 * GPU-composited progress bar using scaleX (zero layout reflow per frame).
 */
export function GsapProgressBar({
  percent,
  barColor = "var(--brand-primary)",
  trackColor = "var(--bg-subtle)",
  heightClass = "h-2.5",
}: {
  percent: number;
  barColor?: string;
  trackColor?: string;
  heightClass?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const ratio = clamped / 100;
  const fillRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = fillRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set(el, { scaleX: ratio });
    });

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(
        el,
        { scaleX: 0 },
        {
          scaleX: ratio,
          duration: 0.65,
          ease: "power3.out",
          scrollTrigger: {
            trigger: el,
            start: "top 95%",
            once: true,
          },
        }
      );
    });

    return () => mm.revert();
  }, [ratio]);

  return (
    <div
      className={`${heightClass} w-full rounded-full overflow-hidden`}
      style={{ backgroundColor: trackColor }}
    >
      <div
        ref={fillRef}
        className="h-full w-full rounded-full will-change-transform"
        style={{
          transformOrigin: "left center",
          transform: `scaleX(${ratio})`,
          backgroundColor: barColor,
        }}
      />
    </div>
  );
}

/** The score out of 100, as a number in a ring. */
export function GsapHealthRing({
  score,
  className = "size-16",
}: {
  score: number;
  /** Sets the size. */
  className?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference * (1 - clamped / 100);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const circleRef = useRef<SVGCircleElement | null>(null);
  const [displayScore, setDisplayScore] = useState(clamped);

  useEffect(() => {
    const circle = circleRef.current;
    const wrap = wrapRef.current;
    if (!circle || !wrap) return;

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: reduce)", () => {
      circle.style.strokeDashoffset = String(targetOffset);
      setDisplayScore(clamped);
    });

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const counter = { val: 0 };
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: wrap,
          start: "top 94%",
          once: true,
        },
      });

      tl.fromTo(
        circle,
        { strokeDashoffset: circumference },
        {
          strokeDashoffset: targetOffset,
          duration: 0.8,
          ease: "power3.out",
        },
        0
      ).to(
        counter,
        {
          val: clamped,
          duration: 0.8,
          ease: "power3.out",
          onUpdate: () => setDisplayScore(Math.round(counter.val)),
          onComplete: () => setDisplayScore(clamped),
        },
        0
      );
    });

    return () => mm.revert();
  }, [clamped, circumference, targetOffset]);

  return (
    <div
      ref={wrapRef}
      className={`relative shrink-0 flex items-center justify-center ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        className="size-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth="6"
        />
        <circle
          ref={circleRef}
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={
            clamped >= 75
              ? "var(--brand-accent)"
              : clamped >= 50
                ? "var(--status-warning)"
                : "var(--status-danger)"
          }
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={targetOffset}
        />
      </svg>
      <span className="absolute text-xl font-bold leading-[1.2] tabular-nums-idr" aria-hidden="true">
        {displayScore}
      </span>
      <span className="sr-only">{clamped} of 100</span>
    </div>
  );
}

/**
 * Scroll-triggered Blur-In reveal for sections.
 * Clears transform/filter/willChange on complete so fixed modals and dropdowns
 * inside children never get trapped in a stacking context.
 */
export function GsapRevealSection({
  children,
  className,
  delay = 0,
  blur = GSAP_BLUR_DEFAULTS.blurPx,
  y = GSAP_BLUR_DEFAULTS.yOffset,
  duration = GSAP_BLUR_DEFAULTS.duration,
  start = "top 92%",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  blur?: number;
  y?: number;
  duration?: number;
  start?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(
        el,
        {
          opacity: 0,
          y,
          filter: `blur(${blur}px)`,
          willChange: "transform, opacity, filter",
        },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration,
          delay,
          ease: GSAP_BLUR_DEFAULTS.ease,
          clearProps: "transform,filter,willChange",
          scrollTrigger: {
            trigger: el,
            start,
            once: true,
          },
        }
      );
    });

    return () => mm.revert();
  }, [blur, delay, duration, start, y]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/**
 * Viewport-batched Scroll Blur-In stagger for card grids and ledger day groups.
 * Uses ScrollTrigger.batch so each visible wave focuses in cleanly without long-list lag.
 */
export function GsapBlurStagger({
  children,
  className,
  blur = GSAP_BLUR_DEFAULTS.blurPx,
  y = GSAP_BLUR_DEFAULTS.yOffset,
  duration = GSAP_BLUR_DEFAULTS.staggerDuration,
  stagger = GSAP_BLUR_DEFAULTS.staggerEach,
  start = "top 93%",
  refreshKey,
}: {
  children: ReactNode;
  className?: string;
  blur?: number;
  y?: number;
  duration?: number;
  stagger?: number;
  start?: string;
  refreshKey?: string | number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const items = Array.from(container.children) as HTMLElement[];
    if (items.length === 0) return;

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.set(items, {
        opacity: 0,
        y,
        filter: `blur(${blur}px)`,
        willChange: "transform, opacity, filter",
      });

      const revealBatch = (batch: Element[]) => {
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration,
          stagger: { each: stagger, from: "start" },
          ease: GSAP_BLUR_DEFAULTS.ease,
          overwrite: true,
          clearProps: "transform,filter,willChange",
        });
      };

      const triggers = ScrollTrigger.batch(items, {
        start,
        once: true,
        onEnter: revealBatch,
        onEnterBack: revealBatch,
      });

      ScrollTrigger.refresh();

      return () => {
        triggers.forEach((t) => t.kill());
        gsap.set(items, { clearProps: "opacity,transform,filter,willChange" });
      };
    });

    return () => mm.revert();
  }, [blur, duration, refreshKey, stagger, start, y]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
}

/**
 * Hairline scroll progress track driven directly by GSAP ScrollTrigger (zero React re-renders).
 */
export function GsapScrollProgressBar({ pathname }: { pathname: string }) {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const setScaleX = gsap.quickSetter(bar, "scaleX");
      const setOpacity = gsap.quickSetter(bar, "opacity");

      const updateVisibility = () => {
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        if (scrollable <= 60) {
          setScaleX(0);
          setOpacity(0);
        }
      };

      updateVisibility();

      const trigger = ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => {
          const scrollable = document.documentElement.scrollHeight - window.innerHeight;
          if (scrollable <= 60) {
            setOpacity(0);
            setScaleX(0);
            return;
          }
          setOpacity(self.progress > 0.01 ? 1 : 0);
          setScaleX(self.progress);
        },
        onRefresh: updateVisibility,
      });

      return () => {
        trigger.kill();
        setScaleX(0);
        setOpacity(0);
      };
    });

    return () => mm.revert();
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden"
    >
      <div
        ref={barRef}
        className="h-full w-full will-change-transform"
        style={{
          transformOrigin: "left center",
          transform: "scaleX(0)",
          opacity: 0,
          background: "linear-gradient(90deg, #023E8A 0%, #0096C7 62%, #90E0EF 100%)",
        }}
      />
    </div>
  );
}
