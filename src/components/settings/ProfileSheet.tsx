"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { processAvatarImageFile } from "@/src/lib/format/avatar";
import type { AuthUser } from "@/src/modules/auth/service";
import { useFeedback } from "@/src/components/ui/Feedback";
import { Modal } from "@/src/components/ui/Primitives";
import { UserAvatar } from "@/src/components/ui/UserAvatar";
import { explain, saveProfile, SHEET_ACTIONS, useGuardedClose } from "./shared";

/** The photo and the name, saved together. */
export function ProfileSheet({
  user,
  open,
  onClose,
}: {
  user: AuthUser;
  open: boolean;
  onClose: () => void;
}) {
  const { notify } = useFeedback();
  const [name, setName] = useState(user.displayName);
  const [photo, setPhoto] = useState(user.avatarUrl);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const close = useGuardedClose(onClose, saving);
  const fileRef = useRef<HTMLInputElement>(null);

  // Each time it opens, it starts from what is saved.
  useEffect(() => {
    if (!open) return;
    setName(user.displayName);
    setPhoto(user.avatarUrl);
  }, [open, user.displayName, user.avatarUrl]);

  async function choosePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Cleared, so choosing the same photo again still does something.
    e.target.value = "";
    if (!file) return;
    setReading(true);
    try {
      setPhoto(await processAvatarImageFile(file));
    } catch (error) {
      notify(error instanceof Error ? error.message : "This photo could not be read.", "error");
    } finally {
      setReading(false);
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await saveProfile(user, { displayName: name.trim(), avatarUrl: photo });
      notify("Profile saved.");
      onClose();
    } catch (error) {
      notify(explain(error), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title="Profile" onClose={close}>
      <form onSubmit={(e) => void save(e)}>
        <div className="flex items-center gap-4">
          <UserAvatar displayName={name.trim() || user.displayName} avatarUrl={photo} size="xl" />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={reading || saving}
              onClick={() => fileRef.current?.click()}
              className="btn-secondary"
            >
              {reading ? "Reading..." : photo ? "Change Photo" : "Add Photo"}
            </button>
            {photo && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setPhoto(null)}
                className="btn-ghost"
                style={{ color: "var(--status-danger)" }}
              >
                Remove
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void choosePhoto(e)}
            className="hidden"
          />
        </div>

        <div className="mt-5">
          <label htmlFor="profile-name" className="field-label">
            Name
          </label>
          <input
            id="profile-name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="control-input"
          />
        </div>

        <div className={SHEET_ACTIONS}>
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving || reading} className="btn-primary">
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
