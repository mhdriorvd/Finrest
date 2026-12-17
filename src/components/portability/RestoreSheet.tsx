"use client";

import { formatDateID, formatShortDate, getTodayISO } from "@/src/lib/format/currency";
import type { BackupPayload } from "@/src/modules/portability/backup-schema";
import { Modal } from "@/src/components/ui/Primitives";

/** A chosen backup file, next to what is in Finrest now. */
export interface RestoreChoice {
  backup: BackupPayload;
  current: BackupPayload;
}

/** Whether there is anything to lose. The default categories come with every new user. */
export function hasData(data: BackupPayload): boolean {
  return data.accounts.length + data.transactions.length + data.debts.length > 0;
}

function lastEntry({ transactions }: BackupPayload): string {
  const last = transactions.reduce((latest, t) => (t.date > latest ? t.date : latest), "");
  return last ? formatShortDate(last) : "None";
}

/** What a restore changes, before it does. */
export function RestoreSheet({
  choice,
  busy,
  onCancel,
  onRestore,
}: {
  choice: RestoreChoice | null;
  busy: boolean;
  onCancel: () => void;
  onRestore: (choice: RestoreChoice) => void;
}) {
  const madeOn = choice && formatDateID(getTodayISO(new Date(choice.backup.exported_at)));
  const rows: [string, (data: BackupPayload) => string | number][] = [
    ["Transactions", (data) => data.transactions.length],
    ["Last entry", lastEntry],
    ["Accounts", (data) => data.accounts.length],
  ];

  return (
    <Modal
      open={choice !== null}
      title="Restore this backup?"
      description={`From ${madeOn}. It replaces everything in Finrest.`}
      onClose={onCancel}
    >
      {choice && (
        <>
          <table className="-mt-2 w-full text-base leading-[1.5]">
            <thead>
              <tr className="text-sm" style={{ color: "var(--text-secondary)" }}>
                <td />
                <th scope="col" className="w-24 py-1.5 text-right font-normal">
                  Now
                </th>
                <th scope="col" className="w-24 py-1.5 text-right font-normal">
                  After
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, read]) => (
                <tr key={label} style={{ borderTop: "1px solid var(--border-subtle)" }}>
                  <th scope="row" className="py-2.5 text-left font-normal">
                    {label}
                  </th>
                  <td
                    className="py-2.5 text-right tabular-nums-idr"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {read(choice.current)}
                  </td>
                  <td className="py-2.5 text-right font-bold tabular-nums-idr">
                    {read(choice.backup)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {hasData(choice.current) && (
            <p className="mt-3 text-sm leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              A copy of what you have now is downloaded first, so you can go back.
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2.5">
            <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onRestore(choice)}
              disabled={busy}
              className="btn-expense"
            >
              {busy ? "Replacing..." : "Replace My Data"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
