import Link from "next/link";
import { notFound } from "next/navigation";

import { ONBOARDING_FORM, ONBOARDING_TOTAL_STEPS } from "@/components/onboarding/onboardingConfig";
import { FUNNEL_EVENTS, FUNNEL_STEP_LABEL } from "@/lib/analytics/funnelEvents";
import { requireStudioMember } from "@/lib/studio/member";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Studio → Funnel. Handover 81 Part 7: drop-off without SQL.
 *
 * Two readings of the same funnel:
 *   1. Events (funnel_session_progress): every visitor who opened the
 *      assessment, by the furthest of the five events they reached.
 *      Counting starts when the events shipped (14 December 2026).
 *   2. Leads (leads.funnel_step): everyone who left an email, by the
 *      furthest questionnaire step saved. This has history from before the
 *      events existed, and it is what Handover 77's reorder is judged on.
 * Test leads and test sessions are excluded from both. Super admins only.
 */

export const dynamic = "force-dynamic";

const WINDOWS = [7, 30, 90] as const;
const card = "rounded-2xl border border-brand-lavender/70 bg-white p-5";
const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-brand-gray";
const td = "px-3 py-2 text-sm text-brand-ink";

const STEP_NAME: Record<number, string> = {
  [ONBOARDING_FORM.welcome]: "Welcome",
  [ONBOARDING_FORM.planSelection]: "Plan",
  [ONBOARDING_FORM.program]: "Program",
  [ONBOARDING_FORM.notAlone]: "You are not alone",
  [ONBOARDING_FORM.treatmentFit]: "Treatment fit",
  [ONBOARDING_FORM.specialEvent]: "Special event",
  [ONBOARDING_FORM.eventDate]: "Event date",
  [ONBOARDING_FORM.uploadPhotos]: "Photos",
  [ONBOARDING_FORM.consent]: "Consent",
};

/** The start of the window. Outside the component: a request-time read, not render state. */
function sinceIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function pct(n: number, of: number) {
  return of > 0 ? `${Math.round((n / of) * 100)}%` : "–";
}

export default async function FunnelPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { member } = await requireStudioMember();
  if (!member?.isSuperAdmin) notFound();

  const { days: raw } = await searchParams;
  const days = WINDOWS.find((w) => String(w) === raw) ?? 30;
  const since = sinceIso(days);
  const db = createAdminSupabaseClient();

  const [{ data: sessions }, { data: leads }] = await Promise.all([
    db.from("funnel_session_progress").select("furthest_rank").gte("first_seen", since),
    db
      .from("leads")
      .select("funnel_step, funnel_complete, payment_status")
      .gte("created_at", since)
      .eq("is_test", false)
      .is("deleted_at", null),
  ]);

  // 1. Events: reached = furthest at or beyond the step; stopped = furthest exactly here.
  const ranks = (sessions ?? []).map((r) => r.furthest_rank ?? 0);
  const eventRows = FUNNEL_EVENTS.map((event, i) => {
    const rank = i + 1;
    return {
      event,
      reached: ranks.filter((r) => r >= rank).length,
      stopped: ranks.filter((r) => r === rank).length,
    };
  });
  const opened = eventRows[0]?.reached ?? 0;

  // 2. Leads by furthest questionnaire step saved.
  const leadRows = leads ?? [];
  const byStep = new Map<number, number>();
  let submitted = 0;
  let paid = 0;
  for (const l of leadRows) {
    if (l.funnel_complete) {
      submitted += 1;
      if (l.payment_status === "verified") paid += 1;
      continue;
    }
    const step = l.funnel_step ?? 0;
    byStep.set(step, (byStep.get(step) ?? 0) + 1);
  }
  const steps = [...byStep.entries()].sort((a, b) => a[0] - b[0]);
  const maxCount = Math.max(1, ...steps.map(([, n]) => n));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl text-brand-primary">Funnel</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-brand-gray">
          Where people stop. Paid (verified) is the only sale: it is recorded from a verified Safepay card payment and
          nowhere else. Bank transfers confirmed by hand show in the leads table below, not as an event. Test sessions
          are left out.
        </p>
        <nav className="mt-3 flex gap-2 text-sm">
          {WINDOWS.map((w) => (
            <Link
              key={w}
              href={`/studio/funnel?days=${w}`}
              className={`rounded-full px-3 py-1 ${w === days ? "bg-brand-primary text-white" : "border border-brand-lavender text-brand-gray"}`}
            >
              Last {w} days
            </Link>
          ))}
        </nav>
      </div>

      <section className={card}>
        <h2 className="font-serif text-lg text-brand-primary">Visitors by furthest step</h2>
        <p className="mt-1 text-xs text-brand-gray">One row per funnel session. Counting started 14 December 2026.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[32rem]">
            <thead>
              <tr>
                <th className={th}>Step</th>
                <th className={th}>Reached</th>
                <th className={th}>Of opened</th>
                <th className={th}>Stopped here</th>
              </tr>
            </thead>
            <tbody>
              {eventRows.map((r) => (
                <tr key={r.event} className="border-t border-brand-lavender/50">
                  <td className={td}>{FUNNEL_STEP_LABEL[r.event]}</td>
                  <td className={td}>{r.reached}</td>
                  <td className={td}>{pct(r.reached, opened)}</td>
                  <td className={td}>{r.event === "payment_success" ? "–" : r.stopped}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="font-serif text-lg text-brand-primary">Leads by furthest questionnaire step</h2>
        <p className="mt-1 text-xs text-brand-gray">
          Everyone who left an email in the window: {leadRows.length}. Submitted: {submitted}. Paid: {paid}. The rest
          stopped at the step shown (of {ONBOARDING_TOTAL_STEPS}). Leads saved before 15 December 2026 used the
          earlier, longer numbering, so read a window that crosses that date with care.
        </p>
        {steps.length === 0 ? (
          <p className="mt-3 text-sm text-brand-gray">No unfinished leads in this window.</p>
        ) : (
          <ul className="mt-3 space-y-1.5">
            {steps.map(([step, n]) => (
              <li key={step} className="flex items-center gap-3 text-sm">
                <span className="w-44 shrink-0 text-brand-ink">
                  {step} · {STEP_NAME[step] ?? "Question"}
                </span>
                <span className="h-2 rounded-full bg-brand-lavender" style={{ width: `${(n / maxCount) * 60}%` }} />
                <span className="text-brand-gray">{n}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
