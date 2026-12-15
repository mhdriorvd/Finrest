import type { Transition } from "motion/react";

export const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EASE_IN_EXIT: [number, number, number, number] = [0.4, 0, 1, 1];

export const MOTION_TIMING = {
  pageEnter: 0.28,
  modalEnter: 0.24,
  modalExit: 0.15,
  popoverEnter: 0.18,
  popoverExit: 0.11,
  drawerEnter: 0.26,
  drawerExit: 0.17,
} as const;

export const GSAP_BLUR_DEFAULTS = {
  duration: 0.56,
  staggerDuration: 0.52,
  staggerEach: 0.048,
  blurPx: 9,
  yOffset: 16,
  ease: "power3.out",
} as const;

export const SPRING_NAV_INDICATOR: Transition = {
  type: "spring",
  stiffness: 460,
  damping: 36,
  mass: 0.75,
};

export const SPRING_TACTILE_TAP: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 28,
};
