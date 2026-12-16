import { useRef, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import type { BatchRow } from "@/src/modules/transactions/batch";
import type { SavedSummary } from "./uploadState";

/** Saves all rows or none. Row ids stay the same on a retry, so nothing is recorded twice. */
export function useBatchSave(onSaved: (saved: SavedSummary) => void) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  async function save(rows: BatchRow[]) {
    if (savingRef.current || rows.length === 0) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await apiRequest("/api/transactions/batch", {
        method: "POST",
        body: JSON.stringify({ transactions: rows }),
      });
      onSaved({
        count: rows.length,
        latestDate: rows.reduce((latest, row) => (row.date > latest ? row.date : latest), ""),
      });
    } catch (err) {
      // The browser reports a lost connection as a TypeError with a technical message.
      setError(
        err instanceof Error && !(err instanceof TypeError)
          ? err.message
          : "Could not save. Check your connection and try again."
      );
      setSaving(false);
      savingRef.current = false;
    }
  }

  return { save, saving, error };
}
