"use client";

import { motion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";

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
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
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
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
      className={className}
      style={style}
      aria-hidden="true"
    />
  );
}
