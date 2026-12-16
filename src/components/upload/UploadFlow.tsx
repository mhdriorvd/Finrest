"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckIcon, CloseIcon, RefreshIcon } from "@/src/components/ui/Icons";
import { getTodayISO } from "@/src/lib/format/currency";
import { IMAGE_TYPES, MAX_FILE_BYTES } from "@/src/lib/scan/image";
import { OcrUnavailableError, scanImageFile, stopOcr, warmUpOcr } from "@/src/lib/scan/ocr";
import type { OcrLine } from "@/src/lib/scan/pipeline";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import { buildReceiptDraft, type DraftContext } from "@/src/modules/scan/drafts";
import { detectColumns, tableToDrafts, type ColumnMap } from "@/src/modules/scan/table";
import type { ScanResult } from "@/src/modules/scan/types";
import { MAX_BATCH_ROWS } from "@/src/modules/transactions/limits";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { CameraCapture } from "./CameraCapture";
import { ColumnPicker } from "./ColumnPicker";
import { ReceiptConfirm } from "./ReceiptConfirm";
import { ReviewList } from "./ReviewList";
import { ScanStage } from "./ScanStage";
import { UploadPicker } from "./UploadPicker";
import { uploadReducer, type SavedSummary, type UploadState } from "./uploadState";

const UNSUPPORTED = "Use a JPG, PNG, WEBP, PDF, XLSX, or CSV file.";
const UNREADABLE = "Could not read this file. Try again.";
/** Long enough to see which text was recognised before the result appears. */
const HIGHLIGHT_MS = 700;

/** Its message is written for the person using the app. */
class UploadError extends Error {}

function assertFits(result: ScanResult): ScanResult {
  if (result.drafts.length > MAX_BATCH_ROWS) {
    throw new UploadError(
      `This file has ${result.drafts.length} transactions. Split it into files of ${MAX_BATCH_ROWS} or fewer.`
    );
  }
  return result;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TITLES: Partial<Record<UploadState["step"], string>> = {
  reading: "Scan",
  columns: "Choose columns",
  confirm: "Confirm transaction",
  error: "Upload",
  saved: "Saved",
};

export interface UploadFlowProps {
  accounts: AccountRecord[];
  categories: CategoryRecord[];
  defaultAccountId: string;
  initialFile?: File;
  onStepChange?: (step: UploadState["step"]) => void;
  /** Called when the person leaves the success screen. */
  onSaved: (saved: SavedSummary) => void;
  onManual?: () => void;
  onClose: () => void;
}

export function UploadFlow({
  accounts,
  categories,
  defaultAccountId,
  initialFile,
  onStepChange,
  onSaved,
  onManual,
  onClose,
}: UploadFlowProps) {
  const [state, dispatch] = useReducer(uploadReducer, { step: "pick" });
  const [lines, setLines] = useState<OcrLine[]>([]);
  const requestIdRef = useRef(0);
  const fromCameraRef = useRef(false);

  const context = useMemo<DraftContext>(() => {
    const names = new Map(categories.map((c) => [c.id, c.name]));
    return {
      todayIso: getTodayISO(),
      accounts,
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        type: c.type,
        parentName: c.parentId ? (names.get(c.parentId) ?? null) : null,
      })),
    };
  }, [accounts, categories]);

  const readImageFile = useCallback(
    async (file: Blob, onLines: (found: OcrLine[]) => void): Promise<ScanResult> => {
      let shownAt = 0;
      const { reading } = await scanImageFile(file, (found) => {
        shownAt = performance.now();
        onLines(found);
      });
      if (!prefersReducedMotion()) {
        await wait(Math.max(0, HIGHLIGHT_MS - (performance.now() - shownAt)));
      }
      const { totalText, dateText } = reading.transaction;
      const found = totalText !== "" || dateText !== null;
      return { drafts: found ? [buildReceiptDraft(reading, context)] : [], balanceMismatch: false };
    },
    [context]
  );

  const handleFile = useCallback(
    async (file: Blob) => {
      const requestId = ++requestIdRef.current;
      const isImage = IMAGE_TYPES.includes(file.type);
      setLines([]);
      dispatch({
        type: "start",
        requestId,
        previewUrl: isImage ? URL.createObjectURL(file) : null,
      });
      try {
        if (file.size > MAX_FILE_BYTES) throw new UploadError("This file is larger than 10 MB.");
        let result: ScanResult;
        if (isImage) {
          result = await readImageFile(file, (found) => {
            if (requestIdRef.current === requestId) setLines(found);
          });
        } else if (file instanceof File && /\.(csv|xlsx)$/i.test(file.name)) {
          const { parseSpreadsheetFile } = await import("@/src/lib/portability/client-export");
          const rows = await parseSpreadsheetFile(file);
          const map = detectColumns(rows);
          if (!map && rows.length > 0) {
            dispatch({ type: "columns", requestId, rows });
            return;
          }
          result = map ? tableToDrafts(rows, map, context) : { drafts: [], balanceMismatch: false };
        } else {
          throw new UploadError(UNSUPPORTED);
        }
        assertFits(result);
        dispatch({ type: "result", requestId, result });
      } catch (error) {
        let message = UNREADABLE;
        if (error instanceof UploadError) message = error.message;
        if (error instanceof OcrUnavailableError) {
          message = "Could not load the reader. Check your connection and try again.";
        }
        dispatch({ type: "fail", requestId, message });
      }
    },
    [context, readImageFile]
  );

  function handleColumns(rows: string[][], map: ColumnMap) {
    const requestId = ++requestIdRef.current;
    dispatch({ type: "start", requestId, previewUrl: null });
    try {
      dispatch({ type: "result", requestId, result: assertFits(tableToDrafts(rows, map, context)) });
    } catch (error) {
      const message = error instanceof UploadError ? error.message : UNREADABLE;
      dispatch({ type: "fail", requestId, message });
    }
  }

  useEffect(() => {
    if (initialFile) void handleFile(initialFile);
    else warmUpOcr();
    return () => {
      requestIdRef.current += 1;
      stopOcr();
    };
    // Once per opened flow: the caller remounts it with a new key for another file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const previewUrl = state.step === "reading" ? state.previewUrl : null;
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    onStepChange?.(state.step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.step]);

  function restart() {
    requestIdRef.current += 1;
    if (state.step === "reading") stopOcr();
    dispatch({ type: fromCameraRef.current ? "open_camera" : "reset" });
  }

  const title =
    state.step === "review"
      ? `Review ${state.result.drafts.length} transactions`
      : TITLES[state.step];
  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {title && (
        <div className="flex items-center justify-between gap-2.5 px-4 pb-3 pt-3 sm:px-5 sm:pt-5">
          {state.step === "saved" ? (
            <span className="h-11 w-11" aria-hidden="true" />
          ) : (
            <RoundButton label="Start over" onClick={restart}>
              <RefreshIcon size={17} />
            </RoundButton>
          )}
          <h2 className="text-base font-bold leading-[1.2] tracking-tight">{title}</h2>
          <RoundButton
            label="Close"
            onClick={state.step === "saved" ? () => onSaved(state.saved) : onClose}
          >
            <CloseIcon size={16} />
          </RoundButton>
        </div>
      )}

      {state.step === "pick" && (
        <div className="overflow-y-auto thin-scroll px-4 pb-5 sm:px-5">
          {accounts.length === 0 ? (
            <p
              className="py-8 text-center text-base leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              Add an account first, then come back to upload a receipt.
            </p>
          ) : (
            <UploadPicker
              onFile={handleFile}
              onOpenCamera={() => {
                fromCameraRef.current = true;
                dispatch({ type: "open_camera" });
              }}
            />
          )}
        </div>
      )}

      {state.step === "camera" && (
        <CameraCapture
          onPhoto={handleFile}
          onClose={() => {
            fromCameraRef.current = false;
            dispatch({ type: "reset" });
          }}
        />
      )}

      {state.step === "reading" && (
        <div className="overflow-y-auto thin-scroll px-4 pb-5 sm:px-5">
          <ScanStage previewUrl={state.previewUrl} lines={lines} />
        </div>
      )}

      {state.step === "columns" && (
        <ColumnPicker rows={state.rows} onPick={(map) => handleColumns(state.rows, map)} />
      )}

      {state.step === "review" && (
        <ReviewList
          result={state.result}
          accounts={accounts}
          categories={categories}
          defaultAccountId={defaultAccountId}
          onSaved={(saved) => dispatch({ type: "saved", saved })}
        />
      )}

      {state.step === "confirm" && (
        <ReceiptConfirm
          draft={state.draft}
          accounts={accounts}
          categories={categories}
          defaultAccountId={defaultAccountId}
          onSaved={(saved) => dispatch({ type: "saved", saved })}
        />
      )}

      {state.step === "error" && (
        <div className="space-y-5 px-4 pb-6 pt-4 text-center sm:px-5">
          <p role="alert" className="text-base font-bold leading-[1.5]">
            {state.message}
          </p>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                fromCameraRef.current = false;
                restart();
              }}
              className="btn-primary min-h-[48px] w-full text-base"
            >
              Try another file
            </button>
            {onManual && (
              <button
                type="button"
                onClick={onManual}
                className="btn-secondary min-h-[48px] w-full text-base"
              >
                Enter manually
              </button>
            )}
          </div>
        </div>
      )}

      {state.step === "saved" && (
        <div className="space-y-5 px-4 pb-6 pt-4 text-center sm:px-5">
          <span
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--money-income-bg)", color: "var(--money-income)" }}
          >
            <CheckIcon size={26} />
          </span>
          <p role="status" className="text-xl font-bold leading-[1.2]">
            Saved {state.saved.count} {state.saved.count === 1 ? "transaction" : "transactions"}
          </p>
          <button
            type="button"
            onClick={() => onSaved(state.saved)}
            className="btn-primary min-h-[48px] w-full text-base"
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
}

function RoundButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors"
      style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-secondary)" }}
    >
      {children}
    </button>
  );
}
