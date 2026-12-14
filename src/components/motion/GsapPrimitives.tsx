"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { formatIDR, formatSignedIDR } from "@/src/lib/format/currency";
import { DecryptedText } from "@/src/components/reactbits";

gsap.registerPlugin(ScrollTrigger);

function isReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
      duration: 0.55,
      ease: "power2.out",
      onUpdate: () => {
        setDisplayValue(Math.round(currentRef.current.val));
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
    return (
      <DecryptedText
        key={`idr-pv-${decryptCycle}`}
        text={finalText}
        animateOn="view"
        speed={24}
        maxIterations={7}
        sequential={false}
        characters="0123456789Rp.•"
        scrambleColor="currentColor"
        parentClassName={className}
        style={style}
      />
    );
  }

  return (
    <span className={className} style={style}>
      {text}
    </span>
  );
}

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
  const fillRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = fillRef.current;
    if (!el) return;
    if (isReducedMotion()) {
      el.style.width = `${clamped}%`;
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { width: "0%" },
        {
          width: `${clamped}%`,
          duration: 0.6,
          ease: "power2.out",
          scrollTrigger: {
            trigger: el,
            start: "top 96%",
            once: true,
          },
        }
      );
    }, el);

    return () => ctx.revert();
  }, [clamped]);

  return (
    <div
      className={`${heightClass} w-full rounded-full overflow-hidden`}
      style={{ backgroundColor: trackColor }}
    >
      <div
        ref={fillRef}
        className="h-full rounded-full"
        style={{ width: `${clamped}%`, backgroundColor: barColor }}
      />
    </div>
  );
}

export function GsapHealthRing({
  score,
  size = 64,
}: {
  score: number;
  size?: number;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference * (1 - clamped / 100);
  const circleRef = useRef<SVGCircleElement | null>(null);
  const [displayScore, setDisplayScore] = useState(clamped);

  useEffect(() => {
    const circle = circleRef.current;
    if (!circle) return;

    if (isReducedMotion()) {
      circle.style.strokeDashoffset = String(targetOffset);
      setDisplayScore(clamped);
      return;
    }

    const counter = { val: 0 };
    const ctx = gsap.context(() => {
      gsap.fromTo(
        circle,
        { strokeDashoffset: circumference },
        {
          strokeDashoffset: targetOffset,
          duration: 0.75,
          ease: "power2.out",
        }
      );
      gsap.to(counter, {
        val: clamped,
        duration: 0.75,
        ease: "power2.out",
        onUpdate: () => setDisplayScore(Math.round(counter.val)),
        onComplete: () => setDisplayScore(clamped),
      });
    }, circle);

    return () => ctx.revert();
  }, [clamped, circumference, targetOffset]);

  return (
    <div
      className="relative shrink-0 flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        className="-rotate-90"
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
      <span className="absolute text-sm font-extrabold tabular-nums-idr">{displayScore}</span>
    </div>
  );
}

export function GsapRevealSection({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || isReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.45,
          delay,
          ease: "power2.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: el,
            start: "top 94%",
            once: true,
          },
        }
      );
    }, el);

    return () => ctx.revert();
  }, [delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
