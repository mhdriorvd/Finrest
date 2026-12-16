import { describe, expect, it, vi } from "vitest";
import { readImage, ScanReadError } from "@/src/modules/scan/model";

const categories = [
  { id: "uuid-food", name: "Food", type: "expense" as const, parentName: null },
];
const answer = JSON.stringify({
  transactions: [{ type: "expense", merchant: "Toko", totalText: "10.900", categoryId: "c1" }],
});
const IMAGE = "data:image/png;base64,AAAA";
const runner = (...outputs: unknown[]) => {
  const run = vi.fn();
  for (const output of outputs) run.mockResolvedValueOnce(output);
  return { run };
};

describe("readImage", () => {
  it("accepts fenced JSON and maps category aliases back to ids", async () => {
    const scan = await readImage(
      runner({ response: "```json\n" + answer + "\n```" }),
      IMAGE,
      categories
    );
    expect(scan.transactions[0]).toMatchObject({ totalText: "10.900", categoryId: "uuid-food" });
  });

  it("accepts chat completion and already parsed responses", async () => {
    const chat = runner({ choices: [{ message: { content: answer } }] });
    expect((await readImage(chat, IMAGE, categories)).transactions).toHaveLength(1);
    const parsed = runner({ response: JSON.parse(answer) });
    expect((await readImage(parsed, IMAGE, categories)).transactions).toHaveLength(1);
  });

  it("retries a malformed answer once", async () => {
    const ai = runner({ response: "not json" }, { response: answer });
    expect((await readImage(ai, IMAGE, categories)).transactions).toHaveLength(1);
    expect(ai.run).toHaveBeenCalledTimes(2);
  });

  it("rejects numeric totals because JSON would drop trailing zeros", async () => {
    const bad = { response: '{"transactions":[{"type":"expense","totalText":10.900}]}' };
    const ai = runner(bad, { response: answer });
    expect((await readImage(ai, IMAGE, categories)).transactions[0].totalText).toBe("10.900");
  });

  it("fails without leaking the answer or the provider error", async () => {
    const ai = runner({ response: "SECRET-MERCHANT" }, { response: "SECRET-MERCHANT" });
    const error = await readImage(ai, IMAGE, categories).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ScanReadError);
    expect(String(error)).not.toContain("SECRET");
    expect(ai.run).toHaveBeenCalledTimes(2);

    const failing = { run: vi.fn().mockRejectedValue(new Error("SECRET-PROVIDER")) };
    const providerError = await readImage(failing, IMAGE, categories).catch((e: unknown) => e);
    expect(providerError).toBeInstanceOf(ScanReadError);
    expect(JSON.stringify(providerError) + String(providerError)).not.toContain("SECRET");
    expect((providerError as Error).cause).toBeUndefined();
  });
});
