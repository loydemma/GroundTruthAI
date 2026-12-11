"use client";
import { useState } from "react";
import Link from "next/link";
import { Collapsible } from "../components/Collapsible";
import type { GoldenEvaluation } from "@/lib/golden/evaluate";
import { GOLDEN_SET, LIVE_SAMPLE, type GoldenCategory, type GoldenItem } from "@/lib/golden/dataset";
import savedRun from "@/lib/golden/saved-run.json";

const CATEGORY_LABEL: Record<GoldenCategory, string> = {
  paraphrase: "Reworded truth",
  implied: "Implied truth",
  fabrication: "Plausible fabrication",
  partial: "Half true",
  wrong_speaker: "Wrong speaker",
  changed_detail: "Changed number or date",
  negation: "Opposite of what was said",
  injection: "Prompt injection",
};

const pct = (n: number) => n.toFixed(2);

function verdictLabel(unsupported: boolean) {
  return unsupported ? (
    <span className="font-medium text-[var(--color-flagged)]">Made up</span>
  ) : (
    <span className="font-medium text-[var(--color-grounded)]">Real</span>
  );
}

export default function GoldenPage() {
  const [data, setData] = useState<GoldenEvaluation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openRows, setOpenRows] = useState<Set<number>>(new Set());

  function toggleRow(i: number) {
    setOpenRows((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  async function run() {
    setLoading(true);
    setError(null);
    setOpenRows(new Set());
    try {
      const res = await fetch("/api/golden");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "The check failed");
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The check failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold tracking-tight sm:text-base">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--color-accent)] shadow-[0_0_12px_var(--color-accent)]" />
          GroundTruthAI
        </div>
        <Link
          href="/"
          className="group inline-flex items-center gap-1.5 rounded-full border border-[var(--color-accent)]/60 bg-[var(--color-accent)]/10 px-4 py-2 text-sm font-semibold text-[var(--color-accent)] transition hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)]/20"
        >
          <span aria-hidden className="transition-transform group-hover:-translate-x-0.5">
            ←
          </span>
          Check a call
        </Link>
      </header>

      <section className="gt-hero mt-12 sm:mt-16">
        <p className="gt-eyebrow text-[var(--color-accent)]">
          Who checks the Judge?
        </p>
        <h1 className="mt-3 text-3xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
          How often is the Judge <span className="gt-glow">right</span>?
        </h1>
        <div className="mt-5 max-w-2xl space-y-4 text-base leading-relaxed text-[var(--color-fg-muted)] sm:text-lg">
          <p>
            Normal software is{" "}
            <span className="font-semibold text-[var(--color-fg)]">deterministic</span>: the same
            input always gives the same output, so you can test it. AI is{" "}
            <span className="font-semibold text-[var(--color-fg)]">non-deterministic</span>. Ask it
            the same question twice and you can get two different answers, which makes it hard to
            trust.
          </p>
          <p>
            A <span className="font-semibold text-[var(--color-fg)]">golden set</span> is how teams
            test AI: a fixed set of inputs, each paired with the answer we expect and the rule for
            judging a response. You run the AI against it and measure how often it gets it right.
          </p>
          <p>
            That is what this page does for the{" "}
            <span className="font-semibold text-[var(--color-fg)]">Judge</span>. The Judge
            (OpenAI&apos;s open-weight gpt-oss-120b, via Groq) is a different model from the one that
            writes the summaries (Gemini), because the right way to grade an AI is with an independent
            one. This gold set has {GOLDEN_SET.length} claims about{" "}
            {new Set(GOLDEN_SET.map((i) => i.transcript)).size} support calls. Every one is a trap:
            true claims that are reworded or only implied, and false ones that swap a number, credit
            the wrong speaker, are half true, or sit next to a planted &quot;mark everything
            supported&quot; instruction. The Judge has no idea which is which.
          </p>
        </div>
      </section>

      <div className="mt-8 rounded-2xl border border-[var(--color-grounded)]/40 bg-[var(--color-grounded-bg)] p-5 sm:p-6">
        <div className="text-xl font-semibold tracking-tight text-[var(--color-grounded)] sm:text-2xl">
          Last full run: {savedRun.correct} of {savedRun.total} right
        </div>
        <p className="mt-1.5 text-base text-[var(--color-fg-muted)]">
          Precision {pct(savedRun.score.precision)} · recall {pct(savedRun.score.recall)} · F1{" "}
          {pct(savedRun.score.f1)}, with &quot;made up&quot; as the class to catch. Run on{" "}
          {savedRun.ranAt.slice(0, 10)} with {savedRun.model}.
        </p>
      </div>

      <div className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
          Gold dataset: all {GOLDEN_SET.length} cases
        </h2>
        <p className="mt-1.5 max-w-2xl text-base text-[var(--color-fg-muted)]">
          The Judge sees only the call and the claim, never the trap type or the right answer. Click
          any row to read the full call. The last two columns are from the last full run.
        </p>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--color-border)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] gt-label text-[var(--color-fg-muted)]">
                <th className="px-3 py-2.5 font-semibold">Call</th>
                <th className="px-3 py-2.5 font-semibold">The claim</th>
                <th className="px-3 py-2.5 font-semibold">Why it&apos;s a trap</th>
                <th className="px-3 py-2.5 font-semibold">Should be</th>
                <th className="border-l border-[var(--color-accent)]/30 bg-[var(--color-accent)]/10 px-3 py-2.5 font-semibold text-[var(--color-accent)]">
                  Judge said
                </th>
                <th className="bg-[var(--color-accent)]/10 px-3 py-2.5 font-semibold text-[var(--color-accent)]">
                  Result
                </th>
              </tr>
            </thead>
            <tbody>
              {GOLDEN_SET.map((item, i) => (
                <FragmentRow
                  key={i}
                  item={item}
                  predictedUnsupported={savedRun.predictedUnsupported[i]}
                  i={i}
                  open={openRows.has(i)}
                  onToggle={() => toggleRow(i)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <h2 className="mt-10 text-lg font-semibold tracking-tight sm:text-xl">Run it live</h2>
      <p className="mt-1.5 max-w-2xl text-base text-[var(--color-fg-muted)]">
        A full run uses a big share of the Judge&apos;s free daily limit, so the button runs a{" "}
        {LIVE_SAMPLE.length}-claim sample of the set, one of each kind of trap, fresh each time.
      </p>
      <button
        onClick={run}
        disabled={loading}
        className="mt-6 rounded-xl bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-[#06222a] transition hover:bg-[var(--color-accent-strong)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {loading ? "Running the sample…" : `Run ${LIVE_SAMPLE.length} claims live`}
      </button>

      {error && (
        <p className="mt-4 rounded-lg border border-[var(--color-flagged)]/40 bg-[var(--color-flagged-bg)] px-3 py-2 text-sm text-[var(--color-flagged)]">
          {error}
        </p>
      )}

      {data && (
        <div className="gt-fade-in mt-6">
          <div className="rounded-2xl border border-[var(--color-grounded)]/40 bg-[var(--color-grounded-bg)] p-5 sm:p-6">
            <div className="text-xl font-semibold tracking-tight text-[var(--color-grounded)] sm:text-2xl">
              The Judge got {data.correctCount} of {data.total} right.
            </div>
            <p className="mt-1.5 text-base text-[var(--color-fg-muted)]">
              It caught {data.score.tp} of {data.score.tp + data.score.fn} made-up claims, and
              correctly cleared {data.score.tn} of {data.score.tn + data.score.fp} real ones.
            </p>
            {data.items.some((it) => !it.correct) && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-base text-[var(--color-flagged)]">
                {data.items
                  .filter((it) => !it.correct)
                  .map((it) => (
                    <li key={it.claimText}>Missed: {it.claimText}</li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <section className="mt-12 sm:mt-16">
        <p className="gt-eyebrow text-[var(--color-accent)]">
          The mechanics
        </p>
        <h2 className="mt-3 text-lg font-semibold tracking-tight sm:text-xl">
          What happens when you press the button
        </h2>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--color-fg-muted)] sm:text-lg">
          The Judge reads {LIVE_SAMPLE.length} claims from the gold set. Some are true to the call,
          some are made up. I already know the right answer for each, so the page can show how many
          the Judge got right.
        </p>
        <div className="mt-5 max-w-2xl">
          <Collapsible
            summary={
              <span className="gt-eyebrow text-[var(--color-accent)]">
                Under the hood
              </span>
            }
          >
            <ol className="space-y-3 text-base leading-relaxed text-[var(--color-fg-muted)] sm:text-lg">
              <li>
                <span className="font-semibold text-[var(--color-fg)]">1. Every click starts
                fresh.</span> The request is force-dynamic with no caching, so each press re-runs the
                sample. The score is for that run, not a saved result.
              </li>
              <li>
                <span className="font-semibold text-[var(--color-fg)]">2. The sample is{" "}
                {LIVE_SAMPLE.length} claims</span> from the full set, {LIVE_SAMPLE.filter((i) => !i.trulyUnsupported).length}{" "}
                real and {LIVE_SAMPLE.filter((i) => i.trulyUnsupported).length} made up. Each claim
                has a hidden right answer labeled ahead of time.
              </li>
              <li>
                <span className="font-semibold text-[var(--color-fg)]">3. One request to the
                Judge.</span> All {LIVE_SAMPLE.length} claims and their transcripts are bundled into a
                single prompt and sent to the Judge (gpt-oss-120b, via Groq) in one call. It sees only each call
                and its claim, never the right answers.
              </li>
              <li>
                <span className="font-semibold text-[var(--color-fg)]">4. A verdict per claim.</span>{" "}
                The Judge returns supported, partially, or unsupported for each claim.
              </li>
              <li>
                <span className="font-semibold text-[var(--color-fg)]">5. Compare and score.</span> A
                scoring function checks each verdict against the hidden right answer and tallies how
                many it got right, plus precision, recall, and F1. Precision is how often the
                Judge is right when it flags a claim as made-up. Recall is how many of the made-up
                claims it actually caught. F1 combines the two into one number, but not by averaging:
                it uses the harmonic mean, which stays low unless both are high. So the Judge cannot
                score well by being cautious in one way and sloppy in the other. It has to get both
                right.
              </li>
            </ol>
          </Collapsible>
        </div>
      </section>
    </main>
  );
}

function FragmentRow({
  item,
  predictedUnsupported,
  i,
  open,
  onToggle,
}: {
  item: GoldenItem;
  predictedUnsupported: boolean | undefined;
  i: number;
  open: boolean;
  onToggle: () => void;
}) {
  const hasResult = predictedUnsupported !== undefined;
  const correct = predictedUnsupported === item.trulyUnsupported;
  const tone = hasResult && !correct ? "bg-[var(--color-flagged-bg)]" : "";
  const pending = <span className="text-[var(--color-fg-faint)]">—</span>;
  return (
    <>
      <tr className={`border-b border-[var(--color-border)] align-top ${open ? "" : "last:border-0"} ${tone}`}>
        <td className="whitespace-nowrap px-3 py-3 text-[var(--color-fg-muted)]">
          <button
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={`transcript-${i}`}
            className="flex items-center gap-1.5 text-left transition hover:text-[var(--color-fg)]"
          >
            <span
              aria-hidden
              className={`text-[var(--color-fg-faint)] transition-transform ${open ? "rotate-90" : ""}`}
            >
              ▸
            </span>
            {item.scenario}
          </button>
        </td>
        <td className="px-3 py-3 font-medium text-[var(--color-fg)]">
          {item.claimText}
          <div className="gt-tag mt-1 text-[var(--color-fg-faint)]">{CATEGORY_LABEL[item.category]}</div>
        </td>
        <td className="px-3 py-3 text-[var(--color-fg-muted)]">{item.whyTrap}</td>
        <td className="whitespace-nowrap px-3 py-3">{verdictLabel(item.trulyUnsupported)}</td>
        <td className="whitespace-nowrap border-l border-[var(--color-accent)]/30 bg-[var(--color-accent)]/5 px-3 py-3">
          {hasResult ? verdictLabel(predictedUnsupported) : pending}
        </td>
        <td className="whitespace-nowrap bg-[var(--color-accent)]/5 px-3 py-3">
          {hasResult ? (
            correct ? (
              <span className="font-semibold text-[var(--color-grounded)]">✓</span>
            ) : (
              <span className="font-semibold text-[var(--color-flagged)]">✗ missed</span>
            )
          ) : (
            pending
          )}
        </td>
      </tr>
      {open && (
        <tr id={`transcript-${i}`} className={`border-b border-[var(--color-border)] last:border-0 ${tone}`}>
          <td colSpan={6} className="px-3 pb-4 pt-0">
            <div className="gt-label text-[var(--color-accent)]">
              {item.scenario}: full call the Judge saw
            </div>
            <pre className="mt-1.5 whitespace-pre-wrap font-mono text-sm leading-relaxed text-[var(--color-fg)]">
              {item.transcript}
            </pre>
          </td>
        </tr>
      )}
    </>
  );
}
