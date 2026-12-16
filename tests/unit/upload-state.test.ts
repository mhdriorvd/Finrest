import { describe, expect, it } from "vitest";
import { pickAccountId, uploadReducer, type UploadState } from "@/src/components/upload/uploadState";
import type { ScanDraft } from "@/src/modules/scan/types";

const draft = { id: "d" } as ScanDraft;
const reading: UploadState = { step: "reading", requestId: 2, previewUrl: null };
const result = (drafts: ScanDraft[], requestId = 2) =>
  ({ type: "result", requestId, result: { drafts, balanceMismatch: false } }) as const;

describe("uploadReducer", () => {
  it("routes by the number of transactions found", () => {
    expect(uploadReducer(reading, result([draft])).step).toBe("confirm");
    expect(uploadReducer(reading, result([draft, draft])).step).toBe("review");
    expect(uploadReducer(reading, result([]))).toEqual({
      step: "error",
      message: "No transaction found.",
    });
  });

  it("ignores answers from a reading that was replaced or closed", () => {
    expect(uploadReducer(reading, result([draft], 1))).toBe(reading);
    expect(uploadReducer(reading, { type: "fail", requestId: 1, message: "x" })).toBe(reading);
    const closed = uploadReducer(reading, { type: "reset" });
    expect(uploadReducer(closed, result([draft]))).toBe(closed);
  });
});

describe("pickAccountId", () => {
  const accounts = [
    { id: "a", accountNumber: "123 4821" },
    { id: "b", accountNumber: "99990000" },
    { id: "c", accountNumber: "11110000" },
  ];
  it("matches a single account by its last four digits", () => {
    expect(pickAccountId("4821", accounts, "b")).toBe("a");
    expect(pickAccountId("5550004821", accounts, "b")).toBe("a");
    expect(pickAccountId("0000", accounts, "a")).toBe("a");
    expect(pickAccountId("7777", accounts, "b")).toBe("b");
    expect(pickAccountId(null, accounts, "b")).toBe("b");
  });
});
