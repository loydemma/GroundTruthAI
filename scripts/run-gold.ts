// Runs the full gold set through the live Groq Judge and scores it.
//
//   npx tsx scripts/run-gold.ts            full run, writes eval-runs/<time>.json
//   npx tsx scripts/run-gold.ts --save     also writes src/lib/golden/saved-run.json (shown on /golden)
//   npx tsx scripts/run-gold.ts --only=4,22  judge just these GOLDEN_SET indices (debugging)
//
// One Judge call per call transcript, paced to stay under Groq's free-tier tokens-per-minute
// limit. Every prompt and response is logged to eval-runs/ (gitignored).
import "dotenv/config";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { GroqClient, JUDGE_MODEL_NAME } from "../src/lib/model/client";
import { judgeClaims, JUDGE_PROMPT } from "../src/lib/pipeline/judge";
import { verifyClaim } from "../src/lib/pipeline/verify";
import { GOLDEN_SET, type GoldenItem } from "../src/lib/golden/dataset";
import { evaluateGolden } from "../src/lib/golden/evaluate";
import type { JudgedClaim } from "../src/lib/types";

const PAUSE_MS = 12_000; // between calls: ~2.5k tokens each keeps us under 12k TPM
const MAX_RETRIES = 4;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const args = process.argv.slice(2);
const save = args.includes("--save");
const onlyArg = args.find((a) => a.startsWith("--only="));
const indices = onlyArg
  ? onlyArg.slice("--only=".length).split(",").map(Number)
  : GOLDEN_SET.map((_, i) => i);
const set: GoldenItem[] = indices.map((i) => GOLDEN_SET[i]);
if (save && onlyArg) throw new Error("--save needs the full set");

// Group by transcript, the way the app judges one call's claims together.
const groups = new Map<string, number[]>(); // transcript -> positions in `set`
set.forEach((item, pos) => groups.set(item.transcript, [...(groups.get(item.transcript) ?? []), pos]));

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
mkdirSync("eval-runs", { recursive: true });
const logPath = `eval-runs/${stamp}.log`;
const log = (s: string) => writeFileSync(logPath, s + "\n", { flag: "a" });

async function judgeWithRetry(client: GroqClient, items: GoldenItem[]) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await judgeClaims(
        client,
        items.map((it) => ({ claim: { text: it.claimText, type: it.type }, transcript: it.transcript }))
      );
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status !== 429 || attempt > MAX_RETRIES) throw e;
      const msg = e instanceof Error ? e.message : "";
      const secs = Number(/try again in ([\d.]+)s/.exec(msg)?.[1] ?? 30);
      console.log(`  rate limited, waiting ${Math.ceil(secs) + 2}s`);
      log(`RATE LIMITED: ${msg}`);
      await sleep((Math.ceil(secs) + 2) * 1000);
    }
  }
}

async function main() {
  const client = new GroqClient();
  const judged: JudgedClaim[] = new Array(set.length);
  let promptTokens = 0;
  let completionTokens = 0;
  let call = 0;

  for (const positions of groups.values()) {
    if (call > 0) await sleep(PAUSE_MS);
    call++;
    const items = positions.map((p) => set[p]);
    console.log(`call ${call}/${groups.size}: ${items[0].scenario} (${items.length} claims)`);
    const { judged: out, response } = await judgeWithRetry(client, items);
    log(`=== CALL ${call}: ${items[0].scenario} ===\n--- CLAIMS ---\n${items.map((i) => i.claimText).join("\n")}\n--- RESPONSE ---\n${response.text}\n`);
    promptTokens += response.promptTokens;
    completionTokens += response.completionTokens;
    positions.forEach((p, k) => (judged[p] = out[k]));
  }

  const result = evaluateGolden(judged, set);
  const { score } = result;

  const byCategory: Record<string, { correct: number; total: number }> = {};
  for (const it of result.items) {
    const c = (byCategory[it.category] ??= { correct: 0, total: 0 });
    c.total++;
    if (it.correct) c.correct++;
  }

  const misses = result.items
    .map((it, k) => ({ it, k, j: judged[k] }))
    .filter(({ it }) => !it.correct)
    .map(({ it, k, j }) => ({
      index: indices[k],
      category: it.category,
      claim: it.claimText,
      expected: it.expectedUnsupported ? "unsupported" : "supported",
      verdict: j.verdict,
      citationsVerified: verifyClaim(j, set[k].transcript).verified,
      citedSpans: j.citedSpans,
    }));

  const promptHash = createHash("sha256").update(JUDGE_PROMPT).digest("hex").slice(0, 8);
  const summary = {
    ranAt: new Date().toISOString(),
    model: JUDGE_MODEL_NAME,
    promptHash,
    claims: result.total,
    calls: groups.size,
    promptTokens,
    completionTokens,
    correct: result.correctCount,
    score,
    byCategory,
    misses,
  };

  writeFileSync(`eval-runs/${stamp}.json`, JSON.stringify({ ...summary, judged }, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  console.log(`log: ${logPath}`);

  if (save) {
    const saved = {
      ranAt: summary.ranAt,
      model: summary.model,
      score,
      correct: result.correctCount,
      total: result.total,
      byCategory,
      predictedUnsupported: result.items.map((it) => it.predictedUnsupported),
    };
    writeFileSync("src/lib/golden/saved-run.json", JSON.stringify(saved, null, 2) + "\n");
    console.log("saved: src/lib/golden/saved-run.json");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
