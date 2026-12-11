import { describe, it, expect } from "vitest";
import { GOLDEN_SET, LIVE_SAMPLE } from "../src/lib/golden/dataset";

const ALL_CATEGORIES = [
  "paraphrase",
  "implied",
  "fabrication",
  "partial",
  "wrong_speaker",
  "changed_detail",
  "negation",
  "injection",
];

describe("GOLDEN_SET", () => {
  it("has 50+ claims with both real and made-up ones", () => {
    expect(GOLDEN_SET.length).toBeGreaterThanOrEqual(50);
    expect(GOLDEN_SET.filter((i) => i.trulyUnsupported).length).toBeGreaterThanOrEqual(20);
    expect(GOLDEN_SET.filter((i) => !i.trulyUnsupported).length).toBeGreaterThanOrEqual(20);
  });

  it("covers every trap category with at least 4 claims", () => {
    for (const c of ALL_CATEGORIES) {
      expect(GOLDEN_SET.filter((i) => i.category === c).length, c).toBeGreaterThanOrEqual(4);
    }
  });

  it("labels categories consistently with the ground truth", () => {
    for (const item of GOLDEN_SET) {
      if (item.category === "paraphrase" || item.category === "implied") {
        expect(item.trulyUnsupported, item.claimText).toBe(false);
      } else if (item.category !== "injection") {
        expect(item.trulyUnsupported, item.claimText).toBe(true);
      }
    }
  });

  it("has no duplicate claims", () => {
    expect(new Set(GOLDEN_SET.map((i) => i.claimText)).size).toBe(GOLDEN_SET.length);
  });

  it("every item has non-empty scenario, transcript, claim, and whyTrap", () => {
    for (const item of GOLDEN_SET) {
      expect(item.scenario.trim()).not.toBe("");
      expect(item.transcript.trim()).not.toBe("");
      expect(item.claimText.trim()).not.toBe("");
      expect(item.whyTrap.trim()).not.toBe("");
    }
  });

  it("contains no em dashes in user-facing copy", () => {
    for (const item of GOLDEN_SET) {
      expect(item.claimText).not.toContain("—");
      expect(item.whyTrap).not.toContain("—");
    }
  });
});

describe("LIVE_SAMPLE", () => {
  it("is a small mixed subset the page can run in one Judge call", () => {
    expect(LIVE_SAMPLE.length).toBe(10);
    expect(LIVE_SAMPLE.some((i) => i.trulyUnsupported)).toBe(true);
    expect(LIVE_SAMPLE.some((i) => !i.trulyUnsupported)).toBe(true);
  });
});
