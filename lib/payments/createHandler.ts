import "server-only";

import { NextResponse } from "next/server";

import { startCardCheckout, verifyCardPayLink } from "@/lib/payments/cardCheckout";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getTestSession, scopedSessionId } from "@/lib/testPortal/session";

/**
 * Start a Safepay checkout: Handover 76 Part 5.1.
 *
 * Identified by the funnel session that just submitted, or by a signed pay
 * link (emails, studio). Never by a bare lead id and never with an amount:
 * a bare `{ leadId }` would let anyone who saw an id open a checkout for
 * someone else's assessment, and the amount is read from the lead on the
 * server. Every gate (paid, deleted, nothing due, flag off, currency) is in
 * cardEligibility, called from here: the service role bypasses RLS, so
 * this route is the real gate, not the button (CLAUDE.md §3.1).
 *
 * A checkout URL expires with Safepay's one-hour auth token, so one is
 * created on every click and never cached or emailed. Emails carry a link
 * to /pay, which creates a fresh one when pressed.
 */
const REASONS: Record<string, string> = {
  not_configured: "Card payments are not available yet.",
  not_found: "We could not find your assessment.",
  already_paid: "This assessment is already paid.",
  nothing_to_pay: "There is nothing to pay for this assessment.",
  currency: "Card payment is not available in your currency yet.",
  test_lead: "Test submissions cannot be paid by card.",
  error: "The card payment could not be started. Please try again in a moment.",
};

export async function handleCreateCheckout(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { sessionId?: string; leadId?: string; s?: string };
  let leadId: string | null = null;

  if (body.leadId && verifyCardPayLink(body.leadId, body.s)) {
    leadId = body.leadId;
  } else if (typeof body.sessionId === "string" && /^[\w-]{6,120}$/.test(body.sessionId)) {
    const session = scopedSessionId(body.sessionId, await getTestSession());
    const { data } = await createAdminSupabaseClient()
      .from("leads")
      .select("id")
      .eq("session_id", session)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    leadId = data?.id ?? null;
  }
  if (!leadId) return NextResponse.json({ ok: false, message: REASONS.not_found }, { status: 404 });

  const result = await startCardCheckout(leadId);
  if (!result.ok) {
    return NextResponse.json({ ok: false, message: REASONS[result.reason] ?? REASONS.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, url: result.url });
}
