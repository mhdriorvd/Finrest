"use client";

import { motion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import { EASE_OUT_EXPO, MOTION_TIMING, SPRING_NAV_INDICATOR } from "./motionTokens";

export function PageTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION_TIMING.pageEnter, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function MotionTabPill({
  layoutId,
  className,
  style,
}: {
  layoutId: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={SPRING_NAV_INDICATOR}
      className={className}
      style={style}
      aria-hidden="true"
    />
  );
}
