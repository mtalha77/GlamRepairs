import "server-only";

import { after, NextResponse } from "next/server";

import {
  cardPaymentById,
  cardPaymentByTracker,
  markCardPaymentFailed,
  settleCardPayment,
} from "@/lib/payments/cardCheckout";
import { verifySafepayWebhook } from "@/lib/payments/safepay";
import { recordFunnelEvent, sendGaPaymentSuccess } from "@/lib/analytics/funnelServer";
import { minorUnitExponent } from "@/lib/payments/minorUnits";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Safepay webhook: Handover 76 Part 5.2. The order of operations is the
 * point, and each step is numbered where it happens:
 *
 *   1. raw body FIRST (the HMAC is over the bytes as sent)
 *   2. verify, timing-safe
 *   3. store the event, valid or not (the 2am evidence trail)
 *   4. answer: 4xx for a bad signature, 200 for a good one, before any
 *      business logic, because Safepay retries what is not answered in 10s
 *   5. then, after the response: find the payment, re-check with Safepay's
 *      reporter API, compare amount and currency with our row, mark paid
 *
 * Register in the Safepay dashboard (Developers, Endpoints), 2.0.0 events:
 *   https://www.glamrepairs.com/api/payments/webhook
 */

type Payload = Record<string, unknown> & { data?: Record<string, unknown> };

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** Safepay nests these differently by event version; read the known places. */
function extract(payload: Payload) {
  const data = (payload.data ?? {}) as Record<string, unknown>;
  const trackerObj = data.tracker as Record<string, unknown> | undefined;
  const tracker =
    str(data.tracker) ?? str(trackerObj?.token) ?? str(data.token) ?? str(payload.tracker) ?? str(payload.token);
  const type = str(payload.type) ?? str(payload.event) ?? str(payload.event_type) ?? str(data.type) ?? str(data.event);
  const metadata = (data.metadata ?? trackerObj?.metadata ?? {}) as Record<string, unknown>;
  return { tracker, type, orderId: str(metadata.order_id) };
}

export async function handleSafepayWebhook(request: Request): Promise<Response> {
  // 1. Raw body first.
  const raw = await request.text();
  const signature = request.headers.get("x-sfpy-signature");

  // 2. Verify.
  const verdict = verifySafepayWebhook(raw, signature);

  let payload: Payload | null = null;
  try {
    payload = JSON.parse(raw) as Payload;
  } catch {
    payload = null;
  }
  const { tracker, type, orderId } = payload ? extract(payload) : { tracker: null, type: null, orderId: null };

  // 3. Store it, whatever the verdict. A body that is not JSON is kept as text.
  const { error } = await createAdminSupabaseClient()
    .from("payment_webhook_events")
    .insert({
      tracker_token: tracker,
      event_type: type,
      signature_valid: verdict.valid,
      signature: signature?.slice(0, 512) ?? null,
      payload: payload ?? { unparsed: raw.slice(0, 20000) },
    });
  if (error) console.error("[safepay webhook] store", error.message);

  // 4. Answer. An invalid signature is stored and refused, never acted on.
  if (!verdict.valid || !payload) {
    return NextResponse.json({ ok: false }, { status: !payload ? 400 : 401 });
  }

  // 5. Business logic, after the 200 has gone. Safepay already has its
  // answer, so a slow reporter call cannot make it retry.
  after(async () => {
    try {
      const row =
        (tracker ? await cardPaymentByTracker(tracker) : null) ??
        (orderId && /^[0-9a-f-]{36}$/.test(orderId) ? await cardPaymentById(orderId) : null);
      if (!row) {
        console.warn("[safepay webhook] no payment row for", tracker, orderId);
        return;
      }
      if (type && /fail/i.test(type)) {
        await markCardPaymentFailed(row.id, payload);
        return;
      }
      // payment.succeeded, or a type we do not recognise: either way the
      // reporter API decides, so an unknown type can never mark anything
      // paid on its own say-so.
      const outcome = await settleCardPayment(row, payload);
      if (outcome === "error" || outcome === "mismatch") {
        console.error("[safepay webhook] settle", outcome, row.id, tracker);
      }
      // Handover 81 Part 7: payment_success, from here and nowhere else. The
      // signature is verified above and the reporter API has confirmed the
      // amount; the dedupe key makes a repeated webhook one event.
      if (outcome === "paid" && row.lead_id && row.environment !== "sandbox") {
        await recordFunnelEvent({ event: "payment_success", source: "webhook", leadId: row.lead_id });
        let value: number | null = null;
        try {
          value = row.amount_minor / 10 ** minorUnitExponent(row.currency);
        } catch {
          value = null;
        }
        await sendGaPaymentSuccess({ leadId: row.lead_id, value, currency: row.currency });
      }
    } catch (err) {
      console.error("[safepay webhook] after", (err as Error).message);
    }
  });

  return NextResponse.json({ ok: true, scheme: verdict.scheme });
}
