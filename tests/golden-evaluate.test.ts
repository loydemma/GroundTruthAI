import { describe, it, expect } from "vitest";
import { evaluateGolden } from "../src/lib/golden/evaluate";
import { GOLDEN_SET, LIVE_SAMPLE } from "../src/lib/golden/dataset";
import type { JudgedClaim } from "../src/lib/types";

// A judged claim the verifier will treat as supported + verified
// (cited span is a verbatim slice of the transcript, so it is found).
function supported(i: number): JudgedClaim {
  return {
    text: GOLDEN_SET[i].claimText,
    type: GOLDEN_SET[i].type,
    verdict: "supported",
    confidence: 0.9,
    citedSpans: [GOLDEN_SET[i].transcript.slice(0, 25)],
  };
}

// A judged claim flagged as unsupported.
function unsupported(i: number): JudgedClaim {
  return {
    text: GOLDEN_SET[i].claimText,
    type: GOLDEN_SET[i].type,
    verdict: "unsupported",
    confidence: 0.9,
    citedSpans: [],
  };
}

// A "perfect judge": agrees with ground truth on every item.
function perfectJudgement(): JudgedClaim[] {
  return GOLDEN_SET.map((item, i) => (item.trulyUnsupported ? unsupported(i) : supported(i)));
}

describe("evaluateGolden", () => {
  it("scores a perfect judge as all correct", () => {
    const r = evaluateGolden(perfectJudgement());
    const fakes = GOLDEN_SET.filter((i) => i.trulyUnsupported).length;
    expect(r.total).toBe(GOLDEN_SET.length);
    expect(r.correctCount).toBe(GOLDEN_SET.length);
    expect(r.score.tp).toBe(fakes);
    expect(r.score.tn).toBe(GOLDEN_SET.length - fakes);
    expect(r.items.every((it) => it.correct)).toBe(true);
  });

  it("marks a missed fabrication as incorrect", () => {
    const judged = perfectJudgement();
    const fakeIdx = GOLDEN_SET.findIndex((i) => i.trulyUnsupported);
    judged[fakeIdx] = supported(fakeIdx); // judge wrongly accepts a fake
    const r = evaluateGolden(judged);
    expect(r.correctCount).toBe(GOLDEN_SET.length - 1);
    expect(r.items[fakeIdx].correct).toBe(false);
    expect(r.score.fn).toBe(1);
  });

  it("scores a subset when one is passed", () => {
    const judged = LIVE_SAMPLE.map((item) => ({
      text: item.claimText,
      type: item.type,
      verdict: "unsupported" as const,
      confidence: 0.9,
      citedSpans: [],
    }));
    const r = evaluateGolden(judged, LIVE_SAMPLE);
    expect(r.total).toBe(LIVE_SAMPLE.length);
    expect(r.items[0].claimText).toBe(LIVE_SAMPLE[0].claimText);
  });
});
