"use client";

import { Modal } from "@/src/components/ui/Primitives";
import { SHEET_ACTIONS, useGuardedClose } from "./shared";

/** What a reset takes and what it leaves, before it happens. */
export function ResetSheet({
  open,
  busy,
  onBackUp,
  onReset,
  onClose,
}: {
  open: boolean;
  /** "backup" or "reset" while one of them runs. */
  busy: string | null;
  onBackUp: () => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const close = useGuardedClose(onClose, busy !== null);
  return (
    <Modal
      open={open}
      title="Reset all data?"
      description="Start again with an empty Finrest."
      onClose={close}
    >
      <ul className="-mt-1 space-y-1.5 text-base leading-[1.5]">
        <li>
          Every account, transaction, budget, debt, savings goal, bill and payday checklist is
          deleted.
        </li>
        <li>Categories go back to the starter list.</li>
        <li style={{ color: "var(--text-secondary)" }}>Your sign-in, name and photo stay.</li>
      </ul>

      <button
        type="button"
        onClick={onBackUp}
        disabled={busy !== null}
        className="btn-secondary mt-4 w-full"
      >
        {busy === "backup" ? "Downloading..." : "Download Backup First"}
      </button>
      <p className="mt-2 text-sm leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
        Undo works only while this page stays open.
      </p>

      <div className={SHEET_ACTIONS}>
        <button type="button" onClick={onClose} disabled={busy !== null} className="btn-secondary">
          Cancel
        </button>
        <button type="button" onClick={onReset} disabled={busy !== null} className="btn-expense">
          {busy === "reset" ? "Resetting..." : "Reset"}
        </button>
      </div>
    </Modal>
  );
}
