import { NextResponse } from "next/server";

import { CLIENT_FUNNEL_EVENTS, type FunnelEvent } from "@/lib/analytics/funnelEvents";
import { gaClientIdFromCookie, recordFunnelEvent } from "@/lib/analytics/funnelServer";
import { verifyCardPayLink } from "@/lib/payments/cardCheckout";
import { getTestSession } from "@/lib/testPortal/session";

/**
 * Browser funnel events (Handover 81 Part 7). Only assessment_view,
 * assessment_start and checkout_start are accepted here; assessment_submit
 * is recorded by /api/leads and payment_success by the verified webhook, so
 * neither can be sent from a browser. A checkout_start from the /pay page
 * must carry the page's signed link, so a stranger cannot attach events to
 * someone else's lead.
 */
export async function POST(request: Request) {
  if (await getTestSession()) return NextResponse.json({ ok: true, skipped: "test session" });

  let body: { event?: string; sessionId?: string; leadId?: string; s?: string; plan?: string; path?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!body.event || !CLIENT_FUNNEL_EVENTS.has(body.event)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const sessionId = typeof body.sessionId === "string" && /^[\w-]{6,120}$/.test(body.sessionId) ? body.sessionId : null;
  const leadId =
    typeof body.leadId === "string" && /^[0-9a-f-]{36}$/.test(body.leadId) && verifyCardPayLink(body.leadId, body.s)
      ? body.leadId
      : null;
  if (!sessionId && !leadId) return NextResponse.json({ ok: false }, { status: 400 });

  await recordFunnelEvent({
    event: body.event as FunnelEvent,
    source: "client",
    sessionId,
    leadId,
    plan: typeof body.plan === "string" ? body.plan.slice(0, 40) : null,
    path: typeof body.path === "string" ? body.path : null,
    gaClientId: gaClientIdFromCookie(request.headers.get("cookie")),
  });
  return NextResponse.json({ ok: true });
}
