"use client";

import { useEffect, useState, type FormEvent } from "react";
import { EMERGENCY_FUND_PROFILES, type DependentStatus } from "@/src/lib/finance/savings-planner";
import type { AuthUser } from "@/src/modules/auth/service";
import { useFeedback } from "@/src/components/ui/Feedback";
import { FieldHint } from "@/src/components/ui/FormControls";
import { CheckIcon } from "@/src/components/ui/Icons";
import { Modal } from "@/src/components/ui/Primitives";
import { explain, saveProfile, SHEET_ACTIONS, useGuardedClose } from "./shared";

const PROFILES = Object.values(EMERGENCY_FUND_PROFILES);

/** "Single, no dependents · 6 months", for the row that opens the sheet. */
export function emergencyFundSummary(user: AuthUser): string {
  const months = user.emergencyMonthsTarget;
  return `${EMERGENCY_FUND_PROFILES[user.dependentStatus].label} · ${months} ${
    months === 1 ? "month" : "months"
  }`;
}

/** The household and how many months of spending to keep aside, as Savings Goals uses them. */
export function EmergencyFundSheet({
  user,
  open,
  onClose,
}: {
  user: AuthUser;
  open: boolean;
  onClose: () => void;
}) {
  const { notify } = useFeedback();
  const [status, setStatus] = useState<DependentStatus>(user.dependentStatus);
  const [months, setMonths] = useState(String(user.emergencyMonthsTarget));
  const [saving, setSaving] = useState(false);
  const close = useGuardedClose(onClose, saving);

  useEffect(() => {
    if (!open) return;
    setStatus(user.dependentStatus);
    setMonths(String(user.emergencyMonthsTarget));
  }, [open, user.dependentStatus, user.emergencyMonthsTarget]);

  const { minMonths, maxMonths } = EMERGENCY_FUND_PROFILES[status];

  function choose(next: DependentStatus) {
    setStatus(next);
    setMonths(String(EMERGENCY_FUND_PROFILES[next].recommendedMonths));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await saveProfile(user, {
        dependentStatus: status,
        emergencyMonthsTarget: Number(months),
      });
      notify("Emergency fund saved.");
      onClose();
    } catch (error) {
      notify(explain(error), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Emergency fund"
      description="How many months of spending to keep aside."
      onClose={close}
    >
      <form onSubmit={(e) => void save(e)}>
        <fieldset>
          <legend className="field-label">Household</legend>
          <div className="-mx-2.5">
            {PROFILES.map((profile) => {
              const chosen = profile.status === status;
              return (
                <label
                  key={profile.status}
                  className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[12px] px-2.5 transition-colors hover:bg-[var(--bg-subtle)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--brand-focus)]"
                  style={chosen ? { backgroundColor: "var(--brand-tint)" } : undefined}
                >
                  <input
                    type="radio"
                    name="household"
                    value={profile.status}
                    checked={chosen}
                    onChange={() => choose(profile.status)}
                    className="sr-only"
                  />
                  <span
                    className={`min-w-0 flex-1 truncate text-base leading-[1.5] ${chosen ? "font-bold" : ""}`}
                  >
                    {profile.label}
                  </span>
                  <span
                    className="grid h-5 w-5 shrink-0 place-items-center"
                    style={{ color: "var(--brand-primary)" }}
                    aria-hidden="true"
                  >
                    {chosen && <CheckIcon size={18} />}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-4">
          <label htmlFor="ef-months" className="field-label">
            Months to keep aside
          </label>
          <input
            id="ef-months"
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={24}
            value={months}
            onChange={(e) => setMonths(e.target.value)}
            className="control-input tabular-nums-idr"
          />
          <FieldHint>
            {minMonths === maxMonths
              ? `Usual for this household: ${minMonths} months.`
              : `Usual for this household: ${minMonths} to ${maxMonths} months.`}
          </FieldHint>
        </div>

        <div className={SHEET_ACTIONS}>
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
