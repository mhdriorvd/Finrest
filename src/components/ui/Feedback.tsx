"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { EASE_IN_EXIT, EASE_OUT_EXPO } from "@/src/components/motion/motionTokens";
import { useSmoothScroll } from "@/src/components/motion/SmoothScrollProvider";
import { AlertIcon, CheckIcon, CloseIcon } from "./Icons";

type NoticeTone = "success" | "info" | "error";

interface NoticeAction {
  label: string;
  onAction: () => void;
}

interface Notice {
  id: number;
  message: string;
  tone: NoticeTone;
  action?: NoticeAction;
}

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel: string;
}

interface FeedbackContextValue {
  /** A short message at the top of the screen, visible wherever the page is scrolled to. */
  notify: (message: string, tone?: NoticeTone, action?: NoticeAction) => void;
  /** Asks before something is removed. Resolves to true only when the user agrees. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

/** Long enough to read, and twice as long for an error or with something to press. */
function readingTime({ message, tone, action }: Notice): number {
  const base = Math.max(4000, message.length * 70);
  return tone === "error" || action ? base * 2 : base;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [question, setQuestion] = useState<ConfirmOptions | null>(null);
  const answerRef = useRef<((agreed: boolean) => void) | null>(null);
  const nextId = useRef(0);

  const notify = useCallback<FeedbackContextValue["notify"]>(
    (message, tone = "success", action) => {
      nextId.current += 1;
      setNotice({ id: nextId.current, message, tone, action });
    },
    []
  );

  const confirm = useCallback((options: ConfirmOptions) => {
    answerRef.current?.(false);
    setQuestion(options);
    return new Promise<boolean>((resolve) => {
      answerRef.current = resolve;
    });
  }, []);

  const answer = useCallback((agreed: boolean) => {
    answerRef.current?.(agreed);
    answerRef.current = null;
    setQuestion(null);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const clear = () => setNotice(null);
    const timer = window.setTimeout(clear, readingTime(notice));
    // Trying again makes the last error old news.
    if (notice.tone === "error") window.addEventListener("submit", clear, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("submit", clear, true);
    };
  }, [notice]);

  const value = useMemo(() => ({ notify, confirm }), [notify, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      {/* At the top, so it covers neither the bottom navigation, the buttons of an open sheet
          nor the space that the phone keyboard takes. */}
      <div
        className="pointer-events-none fixed inset-x-0 z-[90] px-4 lg:left-[240px]"
        style={{ top: "calc(68px + env(safe-area-inset-top, 0px))" }}
      >
        {/* Both regions always exist: screen readers only announce text added to a known one. */}
        <div role="status">
          <NoticeCard notice={notice?.tone !== "error" ? notice : null} onClose={setNotice} />
        </div>
        <div role="alert">
          <NoticeCard notice={notice?.tone === "error" ? notice : null} onClose={setNotice} />
        </div>
      </div>

      {question && <ConfirmDialog {...question} onAnswer={answer} />}
    </FeedbackContext.Provider>
  );
}

function NoticeCard({
  notice,
  onClose,
}: {
  notice: Notice | null;
  onClose: (next: null) => void;
}) {
  const failed = notice?.tone === "error";
  const done = notice?.tone === "success";
  return (
    <AnimatePresence mode="wait">
      {notice && (
        <motion.div
          key={notice.id}
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE_OUT_EXPO } }}
          exit={{ opacity: 0, y: -8, transition: { duration: 0.14, ease: EASE_IN_EXIT } }}
          className="pointer-events-auto mx-auto flex w-fit max-w-md items-start gap-2.5 rounded-[14px] py-3 pl-3.5 pr-2.5"
          style={{
            backgroundColor: "var(--bg-surface-strong)",
            border: `1px solid ${failed ? "var(--status-danger)" : "var(--border-input)"}`,
            boxShadow: "var(--shadow-popover)",
          }}
        >
          <span
            className="mt-1 shrink-0"
            style={{
              color: failed
                ? "var(--status-danger)"
                : done
                  ? "var(--money-income)"
                  : "var(--brand-accent)",
            }}
            aria-hidden="true"
          >
            {done ? <CheckIcon size={18} /> : <AlertIcon size={18} />}
          </span>
          <p className="min-w-0 py-0.5 text-sm font-bold leading-[1.5]" style={{ color: "var(--text-primary)" }}>
            {notice.message}
          </p>
          {notice.action && (
            <button
              type="button"
              onClick={() => {
                onClose(null);
                notice.action?.onAction();
              }}
              className="tap-target shrink-0 px-1.5 py-0.5 text-sm font-bold leading-[1.5]"
              style={{ color: "var(--brand-accent)" }}
            >
              {notice.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => onClose(null)}
            aria-label="Close message"
            className="tap-target inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
            style={{ color: "var(--text-secondary)" }}
          >
            <CloseIcon size={14} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onAnswer,
}: ConfirmOptions & { onAnswer: (agreed: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { lockScroll, unlockScroll } = useSmoothScroll();

  // The native dialog keeps the focus inside, starts on Cancel and gives the focus back after.
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
    lockScroll();
    return unlockScroll;
  }, [lockScroll, unlockScroll]);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby={message ? "confirm-message" : undefined}
      onClose={(e) => onAnswer(e.currentTarget.returnValue === "yes")}
      // Escape must not also close a sheet that is open behind this question.
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-[20px] transition-[opacity,scale] duration-150 backdrop:bg-black/50 starting:scale-95 starting:opacity-0"
      style={{
        backgroundColor: "var(--bg-surface-strong)",
        border: "1px solid var(--border-input)",
        boxShadow: "var(--shadow-modal)",
        color: "var(--text-primary)",
      }}
    >
      <form method="dialog" className="p-5">
        <h2 id="confirm-title" className="text-xl font-bold leading-[1.2] tracking-[-0.015em] break-words">
          {title}
        </h2>
        {message && (
          <p
            id="confirm-message"
            className="mt-2 text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            {message}
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button value="no" className="btn-secondary">
            Cancel
          </button>
          <button value="yes" className="btn-expense">
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useFeedback must be used within FeedbackProvider.");
  }
  return ctx;
}
