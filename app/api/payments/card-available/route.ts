import { NextResponse } from "next/server";

import { cardEligibility } from "@/lib/payments/cardCheckout";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getTestSession, scopedSessionId } from "@/lib/testPortal/session";

/**
 * Live card eligibility for a funnel session. The completion screen used to
 * trust only the `cardAvailable` flag frozen at submit time in localStorage,
 * so turning PAYMENTS_CARD_ENABLED on later left clients stuck on bank
 * transfer until they started a brand-new assessment.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("sessionId")?.trim() ?? "";
  if (!/^[\w-]{6,120}$/.test(sessionId)) {
    return NextResponse.json({ ok: false, cardAvailable: false });
  }

  const session = scopedSessionId(sessionId, await getTestSession());
  const { data } = await createAdminSupabaseClient()
    .from("leads")
    .select("id")
    .eq("session_id", session)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data?.id) return NextResponse.json({ ok: true, cardAvailable: false });

  const eligible = await cardEligibility(data.id);
  return NextResponse.json({ ok: true, cardAvailable: eligible.ok, reason: eligible.ok ? null : eligible.reason });
}
