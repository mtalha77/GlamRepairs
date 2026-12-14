import "server-only";

import type { FunnelEvent } from "@/lib/analytics/funnelEvents";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Store one funnel event, once. The dedupe key is the event plus the funnel
 * session (or the lead when no session is known), so repeats from the
 * browser, a retried request or a second webhook collapse to one row.
 * Never throws: measurement must not break the funnel.
 */
export async function recordFunnelEvent(input: {
  event: FunnelEvent;
  source: "client" | "server" | "webhook";
  sessionId?: string | null;
  leadId?: string | null;
  plan?: string | null;
  path?: string | null;
  gaClientId?: string | null;
}): Promise<void> {
  if (input.event === "payment_success" && input.source !== "webhook") return;
  try {
    const db = createAdminSupabaseClient();
    let sessionId = input.sessionId ?? null;
    let plan = input.plan ?? null;
    if (input.leadId && (!sessionId || !plan)) {
      const { data } = await db
        .from("leads")
        .select("session_id, selected_plan, is_test")
        .eq("id", input.leadId)
        .maybeSingle();
      if (data?.is_test) return;
      sessionId = sessionId ?? data?.session_id ?? null;
      plan = plan ?? data?.selected_plan ?? null;
    }
    const key = sessionId ?? input.leadId;
    if (!key) return;
    const { error } = await db.from("funnel_events").upsert(
      {
        event: input.event,
        source: input.source,
        session_id: sessionId,
        lead_id: input.leadId ?? null,
        dedupe_key: `${input.event}:${key}`,
        plan,
        path: input.path?.slice(0, 300) ?? null,
        ga_client_id: input.gaClientId?.slice(0, 64) ?? null,
      },
      { onConflict: "dedupe_key", ignoreDuplicates: true },
    );
    if (error) console.error("[funnel event]", input.event, error.message);
  } catch (err) {
    console.error("[funnel event]", input.event, (err as Error).message);
  }
}

/** The GA client id from the `_ga` cookie (GA1.1.<id>), so a server event can join the browser's GA user. */
export function gaClientIdFromCookie(cookieHeader: string | null): string | null {
  const raw = cookieHeader?.match(/(?:^|;\s*)_ga=([^;]+)/)?.[1];
  const parts = raw?.split(".");
  return parts && parts.length >= 4 ? `${parts[2]}.${parts[3]}` : null;
}

/**
 * payment_success to GA4 through the Measurement Protocol, so the one
 * primary conversion is the verified one. Off until GA4_API_SECRET is set
 * (GA4 Admin, Data streams, Measurement Protocol API secrets). Uses the
 * client id captured at submit so the purchase joins the visitor's session.
 */
export async function sendGaPaymentSuccess(input: {
  leadId: string;
  value: number | null;
  currency: string | null;
}): Promise<void> {
  const secret = process.env.GA4_API_SECRET;
  const measurementId = process.env.GA4_MEASUREMENT_ID ?? "G-5B70X63TRH";
  if (!secret) return;
  try {
    const { data } = await createAdminSupabaseClient()
      .from("funnel_events")
      .select("ga_client_id")
      .eq("lead_id", input.leadId)
      .not("ga_client_id", "is", null)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    const clientId = data?.ga_client_id ?? `lead.${input.leadId}`;
    await fetch(
      `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(secret)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: clientId,
          events: [
            {
              name: "payment_success",
              params: {
                transaction_id: input.leadId,
                ...(input.value != null ? { value: input.value, currency: input.currency ?? "PKR" } : {}),
              },
            },
          ],
        }),
      },
    );
  } catch (err) {
    console.error("[ga payment_success]", (err as Error).message);
  }
}
