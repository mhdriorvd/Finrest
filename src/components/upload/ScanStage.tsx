"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { FileIcon } from "@/src/components/ui/Icons";
import type { OcrLine } from "@/src/lib/scan/pipeline";

const HIGHLIGHTS = ["#38BDF8", "#34D399", "#FBBF24", "#FB7185"];
const SWEEP =
  "linear-gradient(90deg, transparent, #38BDF8 18%, #34D399 38%, #FBBF24 58%, #FB7185 78%, transparent)";

/** The moving rainbow line shared by the camera and the reading screen. */
export function ScanSweep() {
  const reducedMotion = useReducedMotion();
  if (reducedMotion) return null;
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-full"
      animate={{ y: ["0%", "96%", "0%"] }}
      transition={{ duration: 2.6, ease: "easeInOut", repeat: Infinity }}
    >
      <div className="h-[3px] w-full" style={{ background: SWEEP }} />
      <div className="h-10 w-full opacity-25" style={{ background: SWEEP, filter: "blur(14px)" }} />
    </motion.div>
  );
}

export function FrameCorners() {
  const corner = "absolute h-7 w-7 border-white";
  return (
    <div className="pointer-events-none absolute inset-3" aria-hidden="true">
      <span className={`${corner} left-0 top-0 rounded-tl-[8px] border-l-[3px] border-t-[3px]`} />
      <span className={`${corner} right-0 top-0 rounded-tr-[8px] border-r-[3px] border-t-[3px]`} />
      <span className={`${corner} bottom-0 left-0 rounded-bl-[8px] border-b-[3px] border-l-[3px]`} />
      <span className={`${corner} bottom-0 right-0 rounded-br-[8px] border-b-[3px] border-r-[3px]`} />
    </div>
  );
}

/** The photo being read: a colour sweep first, then highlights on the text that was found. */
export function ScanStage({
  previewUrl,
  lines,
  progress,
}: {
  previewUrl: string | null;
  lines: OcrLine[];
  progress: string | null;
}) {
  const reducedMotion = useReducedMotion();
  const [ratio, setRatio] = useState(0.7);
  const found = lines.filter((line) => line.confidence >= 45 && line.text.trim().length > 2);

  return (
    <div className="flex flex-col items-center gap-4 py-2">
      {previewUrl ? (
        <div
          className="relative overflow-hidden rounded-[18px]"
          style={{
            aspectRatio: ratio,
            width: `min(100%, calc(min(390px, 88dvh - 160px) * ${ratio}))`,
            backgroundColor: "var(--bg-subtle)",
          }}
        >
          <img
            src={previewUrl}
            alt="Document being read"
            className="h-full w-full object-fill"
            onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
          />
          <div className="absolute inset-0" style={{ backgroundColor: "rgba(4, 27, 54, 0.16)" }} />
          {found.map((line, index) => (
            <motion.span
              key={`${line.box.x0}-${line.box.y0}`}
              aria-hidden="true"
              data-scan-highlight
              initial={reducedMotion ? false : { opacity: 0, scaleX: 0.7 }}
              animate={{ opacity: 0.42, scaleX: 1 }}
              transition={{ duration: 0.22, delay: reducedMotion ? 0 : line.box.y0 * 0.35 }}
              className="absolute origin-left rounded-[3px]"
              style={{
                left: `${line.box.x0 * 100}%`,
                top: `${line.box.y0 * 100}%`,
                width: `${(line.box.x1 - line.box.x0) * 100}%`,
                height: `${(line.box.y1 - line.box.y0) * 100}%`,
                backgroundColor: HIGHLIGHTS[index % HIGHLIGHTS.length],
              }}
            />
          ))}
          <ScanSweep />
          <FrameCorners />
        </div>
      ) : (
        <div
          className="relative flex h-[220px] w-[160px] items-center justify-center overflow-hidden rounded-[18px]"
          style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-secondary)" }}
        >
          <FileIcon size={44} />
          <ScanSweep />
        </div>
      )}
      <p
        role="status"
        className="text-base font-bold leading-[1.5]"
        style={{ color: "var(--text-primary)" }}
      >
        {progress ?? (previewUrl ? "Reading receipt…" : "Reading file…")}
      </p>
    </div>
  );
}
