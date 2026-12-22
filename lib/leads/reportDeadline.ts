/**
 * How long a client waits for their written report, and from when.
 *
 * Talha, 22 December 2026: the free Skin Starter gets 48 hours, so paid work
 * keeps its 24 and one practitioner is not swamped once ads bring free
 * signups in. Every place that promises or tracks a turnaround reads it from
 * here: the confirmation email, the thank-you step, and the studio queue.
 *
 * The clock starts when the work can start: on submission for the free plan,
 * on confirmed payment for a paid one. A paid lead whose payment is still
 * pending has no deadline yet, because nobody is waiting on us.
 */

export const FREE_PLAN_KEY = "free";
export const REPORT_HOURS_FREE = 48;
export const REPORT_HOURS_PAID = 24;

export function reportHoursFor(plan: string | null | undefined): number {
  return plan === FREE_PLAN_KEY ? REPORT_HOURS_FREE : REPORT_HOURS_PAID;
}

/** "within 48 hours", for client-facing copy. */
export function reportWithinPhrase(plan: string | null | undefined): string {
  return `within ${reportHoursFor(plan)} hours`;
}

export type DeadlineInput = {
  selectedPlan: string | null;
  paymentStatus: string | null;
  consentAt: string | null;
  createdAt: string;
  paymentVerifiedAt: string | null;
};

export type ReportDeadline = {
  hours: number;
  startsAt: string;
  dueAt: string;
};

export function reportDeadline(lead: DeadlineInput): ReportDeadline | null {
  const free = lead.selectedPlan === FREE_PLAN_KEY;
  let start: string | null;
  if (free) {
    start = lead.consentAt ?? lead.createdAt;
  } else if (lead.paymentStatus === "verified" || lead.paymentStatus === "waived") {
    // A waived payment (a full gift) has no verification time of its own;
    // the work could start once they submitted.
    start = lead.paymentVerifiedAt ?? lead.consentAt ?? lead.createdAt;
  } else {
    return null;
  }
  const hours = reportHoursFor(lead.selectedPlan);
  const startMs = Date.parse(start);
  if (Number.isNaN(startMs)) return null;
  return {
    hours,
    startsAt: new Date(startMs).toISOString(),
    dueAt: new Date(startMs + hours * 3_600_000).toISOString(),
  };
}

/** Whole hours left (negative once overdue), rounded towards urgency. */
export function hoursLeft(dueAt: string, now: number): number {
  return Math.floor((Date.parse(dueAt) - now) / 3_600_000);
}
