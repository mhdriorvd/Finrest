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
import { openPdf, PdfPasswordError } from "@/src/lib/scan/pdf";
import type { OcrLine } from "@/src/lib/scan/pipeline";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import {
  buildReceiptDraft,
  buildStatementResult,
  type DraftContext,
} from "@/src/modules/scan/drafts";
import { readReceiptLines, type ReceiptReading } from "@/src/modules/scan/receipt-text";
import { readStatement, type StatementLine } from "@/src/modules/scan/statement-text";
import { detectColumns, tableToDrafts, type ColumnMap } from "@/src/modules/scan/table";
import type { ScanResult } from "@/src/modules/scan/types";
import { MAX_BATCH_ROWS } from "@/src/modules/transactions/limits";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { CameraCapture } from "./CameraCapture";
import { ColumnPicker } from "./ColumnPicker";
import { PdfPassword } from "./PdfPassword";
import { ReceiptConfirm } from "./ReceiptConfirm";
import { ReviewList } from "./ReviewList";
import { ScanStage } from "./ScanStage";
import { UploadPicker } from "./UploadPicker";
import { uploadReducer, type SavedSummary, type UploadState } from "./uploadState";

const UNSUPPORTED = "Use a JPG, PNG, WEBP, PDF, XLSX, or CSV file.";
const UNREADABLE = "Could not read this file. Try again.";
const MAX_PDF_PAGES = 20;
/** Fewer dated rows than this in a photo are more likely a receipt than a list. */
const MIN_LIST_ROWS = 3;
/** Long enough to see which text was recognised before the result appears. */
const HIGHLIGHT_MS = 700;

/** Its message is written for the person using the app. */
class UploadError extends Error {}

function receiptResult(reading: ReceiptReading, context: DraftContext): ScanResult {
  const { totalText, dateText } = reading.transaction;
  const found = totalText !== "" || dateText !== null;
  return { drafts: found ? [buildReceiptDraft(reading, context)] : [], balanceMismatch: false };
}

function readTextPages(lines: StatementLine[], context: DraftContext): ScanResult {
  const statement = readStatement(lines);
  if (statement) return buildStatementResult(statement, context);
  // A digital receipt or invoice: its text is exact, unlike a photo.
  return receiptResult(
    readReceiptLines(lines.map(({ text }) => ({ text, confidence: 100 }))),
    context
  );
}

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
  password: "Locked PDF",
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
  /** Set when the surrounding dialog already has a title and a close button. */
  hideHeader?: boolean;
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
  hideHeader = false,
  onStepChange,
  onSaved,
  onManual,
  onClose,
}: UploadFlowProps) {
  const [state, dispatch] = useReducer(uploadReducer, { step: "pick" });
  const [lines, setLines] = useState<OcrLine[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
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
      const { reading, lines: found } = await scanImageFile(file, (found) => {
        shownAt = performance.now();
        onLines(found);
      });
      if (!prefersReducedMotion()) {
        await wait(Math.max(0, HIGHLIGHT_MS - (performance.now() - shownAt)));
      }
      const statement = readStatement(found.map(({ text }) => ({ text, cells: [] })));
      return statement && statement.raw.transactions.length >= MIN_LIST_ROWS
        ? buildStatementResult(statement, context)
        : receiptResult(reading, context);
    },
    [context]
  );

  const readPdfFile = useCallback(
    async (file: Blob, password: string | undefined, requestId: number): Promise<ScanResult> => {
      const pdf = await openPdf(file, password);
      try {
        if (pdf.pageCount > MAX_PDF_PAGES) {
          throw new UploadError(`This PDF has ${pdf.pageCount} pages. The limit is ${MAX_PDF_PAGES}.`);
        }
        const textLines: StatementLine[] = [];
        const scanned: ScanResult["drafts"] = [];
        let hasScannedPage = false;
        for (let index = 0; index < pdf.pageCount; index += 1) {
          if (requestIdRef.current !== requestId) break;
          if (pdf.pageCount > 1) setProgress(`Reading page ${index + 1} of ${pdf.pageCount}…`);
          const page = await pdf.readPage(index);
          if (page.kind === "text") {
            textLines.push(...page.lines);
            continue;
          }
          hasScannedPage = true;
          const { drafts } = await readImageFile(page.image, () => {});
          for (const draft of drafts) {
            scanned.push(
              draft.flags.includes("needs_check")
                ? draft
                : { ...draft, flags: [...draft.flags, "needs_check"] }
            );
          }
        }
        const text = textLines.length > 0 ? readTextPages(textLines, context) : null;
        return {
          drafts: [...(text?.drafts ?? []), ...scanned],
          // Scanned pages hold rows the printed balance covers but their text does not prove.
          balanceMismatch: !hasScannedPage && (text?.balanceMismatch ?? false),
        };
      } finally {
        pdf.close();
      }
    },
    [context, readImageFile]
  );

  const handleFile = useCallback(
    async (file: Blob, password?: string) => {
      const requestId = ++requestIdRef.current;
      const isImage = IMAGE_TYPES.includes(file.type);
      setLines([]);
      setProgress(null);
      dispatch({
        type: "start",
        requestId,
        previewUrl: isImage ? URL.createObjectURL(file) : null,
      });
      try {
        if (file.size > MAX_FILE_BYTES) throw new UploadError("This file is larger than 10 MB.");
        let result: ScanResult;
        const name = file instanceof File ? file.name : "";
        if (isImage) {
          result = await readImageFile(file, (found) => {
            if (requestIdRef.current === requestId) setLines(found);
          });
        } else if (file.type === "application/pdf" || /\.pdf$/i.test(name)) {
          result = await readPdfFile(file, password, requestId);
        } else if (file instanceof File && /\.(csv|xlsx)$/i.test(name)) {
          const { parseSpreadsheetFile } = await import("@/src/lib/portability/read-spreadsheet");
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
        if (error instanceof PdfPasswordError) {
          dispatch({ type: "password", requestId, file, wrong: error.wrong });
          return;
        }
        let message = UNREADABLE;
        if (error instanceof UploadError) message = error.message;
        if (error instanceof OcrUnavailableError) {
          message = "Could not load the reader. Check your connection and try again.";
        }
        dispatch({ type: "fail", requestId, message });
      }
    },
    [context, readImageFile, readPdfFile]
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
      {title && !hideHeader && (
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
        <div className="flex flex-1 flex-col overflow-y-auto thin-scroll px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:px-5">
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
        <div className="flex flex-1 flex-col overflow-y-auto thin-scroll px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:px-5 [&>*]:my-auto">
          <ScanStage previewUrl={state.previewUrl} lines={lines} progress={progress} />
        </div>
      )}

      {state.step === "password" && (
        <PdfPassword
          wrong={state.wrong}
          onSubmit={(password) => void handleFile(state.file, password)}
        />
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
        <div className="my-auto space-y-5 px-4 pb-6 pt-4 text-center sm:px-5">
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
        <div className="my-auto space-y-5 px-4 pb-6 pt-4 text-center sm:px-5">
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
