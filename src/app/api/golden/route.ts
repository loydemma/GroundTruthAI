import { GroqClient } from "@/lib/model/client";
import { judgeClaims } from "@/lib/pipeline/judge";
import { LIVE_SAMPLE } from "@/lib/golden/dataset";
import { evaluateGolden } from "@/lib/golden/evaluate";
import { checkRateLimit, tooManyRequests } from "@/lib/rateLimit";
import { modelErrorResponse } from "@/lib/model/errors";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rl = checkRateLimit(req);
  if (!rl.ok) return tooManyRequests(rl.retryAfter);

  try {
    // The Judge under test is the independent Groq model (not the Gemini Summarizer).
    const judge = new GroqClient();
    // Judge the small live sample in one call. The full set runs offline
    // (scripts/run-gold.ts): it is too big for one call under the free-tier token limit.
    const { judged } = await judgeClaims(
      judge,
      LIVE_SAMPLE.map((item) => ({
        claim: { text: item.claimText, type: item.type },
        transcript: item.transcript,
      }))
    );
    return Response.json(evaluateGolden(judged, LIVE_SAMPLE));
  } catch (e) {
    console.error("golden failed", e);
    return modelErrorResponse(e);
  }
}
