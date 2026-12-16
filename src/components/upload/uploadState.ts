import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { ScanDraft, ScanResult } from "@/src/modules/scan/types";

export interface SavedSummary {
  count: number;
  /** Newest transaction date, so the ledger can show the month it landed in. */
  latestDate: string;
}

export type UploadState =
  | { step: "pick" }
  | { step: "camera" }
  | { step: "reading"; requestId: number; previewUrl: string | null }
  | { step: "password"; file: Blob; wrong: boolean }
  | { step: "columns"; rows: string[][] }
  | { step: "confirm"; draft: ScanDraft }
  | { step: "review"; result: ScanResult }
  | { step: "error"; message: string }
  | { step: "saved"; saved: SavedSummary };

export type UploadAction =
  | { type: "open_camera" }
  | { type: "reset" }
  | { type: "start"; requestId: number; previewUrl: string | null }
  | { type: "result"; requestId: number; result: ScanResult }
  | { type: "password"; requestId: number; file: Blob; wrong: boolean }
  | { type: "columns"; requestId: number; rows: string[][] }
  | { type: "fail"; requestId: number; message: string }
  | { type: "saved"; saved: SavedSummary };

export function uploadReducer(state: UploadState, action: UploadAction): UploadState {
  switch (action.type) {
    case "open_camera":
      return { step: "camera" };
    case "reset":
      return { step: "pick" };
    case "start":
      return { step: "reading", requestId: action.requestId, previewUrl: action.previewUrl };
    case "result":
    case "columns":
    case "password":
    case "fail": {
      // A reading that was closed or restarted may still finish; its answer no longer counts.
      if (state.step !== "reading" || state.requestId !== action.requestId) return state;
      if (action.type === "fail") return { step: "error", message: action.message };
      if (action.type === "password") {
        return { step: "password", file: action.file, wrong: action.wrong };
      }
      if (action.type === "columns") return { step: "columns", rows: action.rows };
      const { drafts } = action.result;
      if (drafts.length === 0) return { step: "error", message: "No transaction found." };
      return drafts.length === 1
        ? { step: "confirm", draft: drafts[0] }
        : { step: "review", result: action.result };
    }
    case "saved":
      return { step: "saved", saved: action.saved };
  }
}

/** Uses the account printed on the document when exactly one of the user's accounts ends with it. */
export function pickAccountId(
  digits: string | null,
  accounts: Pick<AccountRecord, "id" | "accountNumber">[],
  fallbackId: string
): string {
  const tail = digits?.slice(-4) ?? "";
  if (tail.length < 4) return fallbackId;
  const matches = accounts.filter((a) => a.accountNumber.replace(/\D/g, "").endsWith(tail));
  return matches.length === 1 ? matches[0].id : fallbackId;
}
