/**
 * Handover 84 Parts 1 and 2.1: scoring a contact against the ICP.
 *
 * Pure, so it is tested without a database. The signals and their weights
 * come from outreach_icp_signals (editable in the studio, no deploy); this
 * only does the arithmetic and the rules:
 *
 *   score = sum of the weights of the signals met, capped at 100
 *   0 to 39 reject, 40 to 59 hold for review, 60 to 100 eligible
 *   any hard disqualifier rejects, whatever the score
 *   sendable needs eligible AND a named decision maker AND a verified
 *   mailbox AND a second source; the database constraint enforces the same
 */

export type Audience = "brand" | "practitioner";

export type IcpSignal = {
  key: string;
  kind: "signal" | "disqualifier";
  label: string;
  weight: number;
  active: boolean;
};

/** One entry per active signal or disqualifier, met or not. Structured, so the weekly review can compare them. */
export type FitReason = { key: string; kind: "signal" | "disqualifier"; label: string; weight: number; met: boolean };

export type Band = "reject" | "hold" | "eligible";

export const ELIGIBLE_AT = 60;
export const HOLD_AT = 40;

export function bandFor(score: number): Band {
  if (score >= ELIGIBLE_AT) return "eligible";
  if (score >= HOLD_AT) return "hold";
  return "reject";
}

export type ScoreResult = {
  score: number;
  band: Band;
  reasons: FitReason[];
  disqualified: boolean;
  disqualifyReason: string | null;
};

export function scoreContact(signals: IcpSignal[], met: Iterable<string>): ScoreResult {
  const metSet = new Set(met);
  const active = signals.filter((s) => s.active);
  const reasons: FitReason[] = active.map((s) => ({
    key: s.key,
    kind: s.kind,
    label: s.label,
    weight: s.kind === "signal" ? s.weight : 0,
    met: metSet.has(s.key),
  }));
  const score = Math.min(
    100,
    reasons.filter((r) => r.kind === "signal" && r.met).reduce((n, r) => n + r.weight, 0),
  );
  const hits = reasons.filter((r) => r.kind === "disqualifier" && r.met);
  return {
    score,
    band: hits.length ? "reject" : bandFor(score),
    reasons,
    disqualified: hits.length > 0,
    disqualifyReason: hits.length ? hits.map((h) => h.label).join("; ") : null,
  };
}

export type GateInput = {
  score: ScoreResult;
  decisionMaker: boolean;
  emailVerified: boolean;
  secondSourceUrl: string | null;
  sourceUrl: string | null;
};

/** Every condition in Part 2, with the ones that fail named, so the studio can say what is missing. */
export function gate(input: GateInput): { sendable: boolean; missing: string[] } {
  const missing: string[] = [];
  if (input.score.disqualified) missing.push(`disqualified: ${input.score.disqualifyReason}`);
  else if (input.score.band === "reject") missing.push(`score ${input.score.score} is below ${HOLD_AT}: reject`);
  else if (input.score.band === "hold") missing.push(`score ${input.score.score} is ${HOLD_AT} to ${ELIGIBLE_AT - 1}: hold for review`);
  if (!input.decisionMaker) missing.push("no named decision maker");
  if (!input.emailVerified) missing.push("mailbox not verified");
  if (!isUrl(input.sourceUrl)) missing.push("no source URL");
  if (!isUrl(input.secondSourceUrl)) missing.push("no second source confirming the decision maker");
  else if (input.sourceUrl && input.secondSourceUrl!.trim().toLowerCase() === input.sourceUrl.trim().toLowerCase()) {
    missing.push("the second source is the same as the first");
  }
  return { sendable: missing.length === 0, missing };
}

export function isUrl(value: string | null | undefined): boolean {
  return Boolean(value && /^https?:\/\/\S+\.\S+/i.test(value.trim()));
}

/** Part 3.1. The order is the order of the buttons in the studio. */
export const REPLY_CLASSES = [
  { key: "interested", label: "Interested", hint: "Wants to talk" },
  { key: "not_now", label: "Not now", hint: "Right person, wrong timing" },
  { key: "not_relevant", label: "Not relevant", hint: "Right person, wrong offer" },
  { key: "wrong_person", label: "Wrong person", hint: "I don't handle this" },
  { key: "wrong_company", label: "Wrong company", hint: "We do not do that at all" },
  { key: "unsubscribe", label: "Unsubscribe", hint: "Stop" },
  { key: "hostile", label: "Hostile", hint: "Complaint or annoyance" },
] as const;

export type ReplyClass = (typeof REPLY_CLASSES)[number]["key"];

export const isReplyClass = (v: string): v is ReplyClass => REPLY_CLASSES.some((c) => c.key === v);

/** Part 3.2, from counts. Null where the denominator is zero: no rate, not a zero rate. */
export function targetingRates(c: {
  sent: number;
  bounced: number;
  complained: number;
  replies: Partial<Record<ReplyClass, number>>;
  sourced: number;
  qualified: number;
}) {
  const r = (k: ReplyClass) => c.replies[k] ?? 0;
  const classified = REPLY_CLASSES.reduce((n, k) => n + r(k.key), 0);
  const ratio = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);
  return {
    classified,
    misdirect: ratio(r("wrong_person") + r("wrong_company"), classified),
    positive: ratio(r("interested") + r("not_now"), classified),
    bounce: ratio(c.bounced, c.sent),
    complaint: ratio(c.complained, c.sent),
    yield: ratio(c.qualified, c.sourced),
  };
}
