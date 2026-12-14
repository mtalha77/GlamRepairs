/**
 * Handover 81 Part 7: the funnel event schema, shared by browser and server.
 *
 *   assessment_view    onboarding step 1 renders                 browser
 *   assessment_start   first answer submitted (step 1 left)      browser
 *   assessment_submit  consent step completed (lead saved)       server, /api/leads
 *   checkout_start     pay page opened                           browser, verified
 *   payment_success    verified Safepay webhook ONLY             webhook
 *
 * Each is stored once per funnel session (funnel_events.dedupe_key is
 * unique). payment_success is the only primary business conversion; the
 * others are diagnostic steps. Enquiry clicks (call, WhatsApp, email) are a
 * separate event, `enquiry_click`, sent to GA4 only and never counted as a
 * sale or stored as a funnel step.
 */

export const FUNNEL_EVENTS = [
  "assessment_view",
  "assessment_start",
  "assessment_submit",
  "checkout_start",
  "payment_success",
] as const;

export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

/** What the browser may send. assessment_submit and payment_success are server-only. */
export const CLIENT_FUNNEL_EVENTS: ReadonlySet<string> = new Set<FunnelEvent>([
  "assessment_view",
  "assessment_start",
  "checkout_start",
]);

export const FUNNEL_STEP_LABEL: Record<FunnelEvent, string> = {
  assessment_view: "Opened the assessment",
  assessment_start: "Answered the first question",
  assessment_submit: "Completed the consent step",
  checkout_start: "Opened the pay page",
  payment_success: "Paid (verified)",
};
