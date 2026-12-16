import { useEffect, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";

export interface DuplicateCandidate {
  id: string;
  type: "income" | "expense";
  date: string;
  amount: number;
}

/** Ids that look already recorded. Only a hint: saving still works when the check fails. */
export function useDuplicateIds(accountId: string, rows: DuplicateCandidate[]): string[] | null {
  const [ids, setIds] = useState<string[] | null>(null);
  const payload = rows.length > 0 && accountId ? JSON.stringify({ accountId, rows }) : "";

  useEffect(() => {
    if (!payload) {
      setIds(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      apiRequest<{ duplicateIds: string[] }>("/api/transactions/duplicates", {
        method: "POST",
        signal: controller.signal,
        body: payload,
      })
        .then((res) => setIds(res.duplicateIds))
        .catch(() => {});
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [payload]);

  return ids;
}
