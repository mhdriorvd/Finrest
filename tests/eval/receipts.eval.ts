import fs from "node:fs";
import path from "node:path";
import { it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { DEFAULT_USER_CATEGORIES } from "@/src/modules/auth/defaults";
import { buildDrafts } from "@/src/modules/scan/drafts";
import { readImage, type AiRunner } from "@/src/modules/scan/model";
import type { ScanCategory } from "@/src/modules/scan/types";

/**
 * Samples and answers live in tests/eval/private, which git ignores.
 * The result is written to report.txt there.
 * SCAN_EVAL_MODELS (comma separated) and SCAN_EVAL_FILTER narrow the run.
 */
const DIR = path.resolve(process.cwd(), "tests/eval/private");
const MODELS = process.env.SCAN_EVAL_MODELS?.split(",") ?? [
  "@cf/google/gemma-4-26b-a4b-it",
  "@cf/qwen/qwen3.8-27b",
  "@cf/mistralai/mistral-small-3.1-24b-instruct",
];
const TODAY = "2026-12-16";

interface Expected {
  file: string;
  total: number | null;
  date: string | null;
  scored: boolean;
}

const categories: ScanCategory[] = DEFAULT_USER_CATEGORIES.flatMap((parent) => [
  { id: parent.name, name: parent.name, type: parent.type, parentName: null },
  ...(parent.children ?? []).map((child) => ({
    id: `${parent.name} > ${child.name}`,
    name: child.name,
    type: parent.type,
    parentName: parent.name,
  })),
]);

it("compares models on private receipt samples", async () => {
  const filter = process.env.SCAN_EVAL_FILTER ?? "";
  const samples = (
    JSON.parse(fs.readFileSync(path.join(DIR, "expected.json"), "utf8")) as Expected[]
  ).filter((sample) => sample.file.includes(filter));
  const proxy = await getPlatformProxy<{ AI: AiRunner }>({
    configPath: "wrangler.eval.jsonc",
    persist: false,
  });
  const report: string[] = [];

  try {
    for (const model of MODELS) {
      let inputTokens = 0;
      let outputTokens = 0;
      let providerError = "";
      const ai: AiRunner = {
        async run(name, input) {
          try {
            const output = (await proxy.env.AI.run(name, input)) as {
              usage?: { prompt_tokens?: number; completion_tokens?: number };
            };
            inputTokens += output.usage?.prompt_tokens ?? 0;
            outputTokens += output.usage?.completion_tokens ?? 0;
            return output;
          } catch (error) {
            providerError = String(error).slice(0, 200);
            throw error;
          }
        },
      };

      const times: number[] = [];
      const score = { total: 0, totalOk: 0, date: 0, dateOk: 0 };
      report.push(`\n=== ${model}`);
      for (const sample of samples) {
        const bytes = fs.readFileSync(path.join(DIR, sample.file));
        const started = performance.now();
        let line: string;
        try {
          const raw = await readImage(
            ai,
            `data:image/png;base64,${bytes.toString("base64")}`,
            categories,
            model
          );
          const { drafts } = buildDrafts(raw, { categories, accounts: [], todayIso: TODAY });
          const draft = drafts[0];
          const totalOk = drafts.length === 1 && draft.amount === sample.total;
          const dateOk = draft?.date === sample.date;
          if (sample.scored) {
            score.total += 1;
            score.totalOk += totalOk ? 1 : 0;
            if (sample.date) {
              score.date += 1;
              score.dateOk += dateOk ? 1 : 0;
            }
          }
          line = `${totalOk ? "ok  " : "MISS"} total=${draft?.amount} want=${sample.total} | ${
            sample.date ? (dateOk ? "ok" : "MISS") : "n/a"
          } date=${draft?.date} | n=${drafts.length} ${draft?.categoryId} [${draft?.flags}]`;
        } catch {
          if (sample.scored) {
            score.total += 1;
            if (sample.date) score.date += 1;
          }
          line = `FAIL ${providerError}`;
        }
        const ms = performance.now() - started;
        times.push(ms);
        report.push(
          `${sample.file.padEnd(28)} ${sample.scored ? " " : "*"} ${line} ${(ms / 1000).toFixed(1)}s`
        );
      }
      times.sort((a, b) => a - b);
      report.push(
        `SCORE total ${score.totalOk}/${score.total}, date ${score.dateOk}/${score.date}, ` +
          `median ${(times[Math.floor(times.length / 2)] / 1000).toFixed(1)}s, ` +
          `tokens per image in=${Math.round(inputTokens / samples.length)} out=${Math.round(outputTokens / samples.length)}`
      );
    }
  } finally {
    await proxy.dispose();
    // Vitest hides console output of passing tests, so the report goes to the ignored folder.
    fs.writeFileSync(path.join(DIR, "report.txt"), `${report.join("\n")}\n`);
  }
});
