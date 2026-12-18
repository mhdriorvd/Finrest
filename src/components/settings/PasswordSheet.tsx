"use client";

import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { useFeedback } from "@/src/components/ui/Feedback";
import { PasswordInput } from "@/src/components/ui/FormControls";
import { Modal } from "@/src/components/ui/Primitives";
import { explain, SHEET_ACTIONS, useGuardedClose } from "./shared";

export function PasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { notify } = useFeedback();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [saving, setSaving] = useState(false);
  const close = useGuardedClose(onClose, saving);

  // Passwords never wait in a closed sheet.
  useEffect(() => {
    if (open) return;
    setCurrent("");
    setNext("");
  }, [open]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await apiRequest("/api/auth/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      notify("Password changed. Your other devices are signed out.");
      onClose();
    } catch (error) {
      notify(explain(error), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title="Change password" onClose={close}>
      <form onSubmit={(e) => void save(e)}>
        <label htmlFor="pw-current" className="field-label">
          Current password
        </label>
        <PasswordInput
          id="pw-current"
          autoComplete="current-password"
          required
          placeholder=""
          value={current}
          onChange={setCurrent}
        />
        <div className="mt-4">
          <label htmlFor="pw-new" className="field-label">
            New password
          </label>
          <PasswordInput
            id="pw-new"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="At least 8 characters"
            value={next}
            onChange={setNext}
          />
        </div>
        <p className="mt-3 text-sm leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
          Signed in with Google? Your account has no password to change.
        </p>

        <div className={SHEET_ACTIONS}>
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? "Changing..." : "Change Password"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
