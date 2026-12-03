import { cardEligibility, cardPayUrl } from "@/lib/payments/cardCheckout";
import { leadForPay, payState, proofsForLead, proofViewUrl } from "@/lib/payments/proof";
import { formatMoney } from "@/lib/pricing/money";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { formatStudioDateTime } from "@/lib/studio/formatDate";

import CopyText from "@/components/studio/CopyText";

const STATUS: Record<string, string> = {
  created: "Started, not paid",
  paid: "Paid",
  failed: "Failed, or could not start",
  cancelled: "Cancelled by the client",
  mismatch: "Amount did not match, check in Safepay",
};

/**
 * Card payments on the customer page (31 October 2026): how this client
 * paid, every Safepay attempt with its tracker, and a signed card payment
 * link to send when they have not paid yet.
 */
export default async function CardPaymentPanel({ leadId }: { leadId: string }) {
  const admin = createAdminSupabaseClient();
  const [{ data: lead }, { data: attempts }, eligible, proofs] = await Promise.all([
    admin.from("leads").select("payment_method, payment_reference").eq("id", leadId).maybeSingle(),
    admin
      .from("card_payments")
      .select("id, tracker, amount_minor, currency, status, created_at, paid_at, environment")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false })
      .limit(10),
    cardEligibility(leadId),
    proofsForLead(leadId),
  ]);
  const payable = payState(await leadForPay(leadId)) === "due";
  // Handover 78: transfer screenshots the client uploaded on /pay. Each view
  // link lasts two minutes, minted for this page view only.
  const proofLinks = await Promise.all(
    proofs.map(async (p) => ({ ...p, url: p.screenshot_path ? await proofViewUrl(p.screenshot_path) : null })),
  );

  // Handover 76 Part 7 step 6: the webhooks that arrived for these
  // attempts, and whether each signature verified. Evidence, read only.
  const trackers = (attempts ?? []).map((a) => a.tracker).filter((t): t is string => Boolean(t));
  const { data: events } = trackers.length
    ? await admin
        .from("payment_webhook_events")
        .select("id, tracker_token, event_type, signature_valid, received_at")
        .in("tracker_token", trackers)
        .order("received_at", { ascending: false })
        .limit(20)
    : { data: [] as { id: number; tracker_token: string | null; event_type: string | null; signature_valid: boolean; received_at: string }[] };

  return (
    <div className="mt-4 space-y-3 border-t border-brand-lavender/60 pt-4 text-sm">
      {lead?.payment_method ? (
        <p className="text-brand-ink">
          Paid by {lead.payment_method === "card" ? "card" : lead.payment_method === "credit" ? "credit" : "bank transfer"}
          {lead.payment_reference ? <span className="text-brand-gray"> · {lead.payment_reference}</span> : null}
        </p>
      ) : null}
      {proofLinks.length ? (
        <div>
          <p className="font-medium text-brand-ink">Payment screenshots</p>
          <ul className="mt-1 space-y-1 text-brand-gray">
            {proofLinks.map((p) => (
              <li key={p.id}>
                {formatStudioDateTime(p.created_at)} ·{" "}
                {p.url ? (
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-primary underline underline-offset-2">
                    View
                  </a>
                ) : (
                  "file unavailable"
                )}{" "}
                · {p.status === "verified" ? "verified" : "waiting for you to check the transfer"}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {payable ? (
        <div>
          <p className="text-brand-gray">
            Payment link for this client ({eligible.ok ? "card or " : ""}bank transfer with screenshot upload):
          </p>
          <CopyText value={cardPayUrl(leadId)} />
        </div>
      ) : null}
      {attempts?.length ? (
        <div>
          <p className="font-medium text-brand-ink">Card attempts</p>
          <ul className="mt-1 space-y-1 text-brand-gray">
            {attempts.map((a) => (
              <li key={a.id}>
                {formatStudioDateTime(a.created_at)} · {formatMoney(Number(a.amount_minor), a.currency, 2)} ·{" "}
                {STATUS[a.status] ?? a.status}
                {a.environment === "sandbox" ? " · sandbox" : ""}
                {a.tracker ? <span className="block break-all text-xs">Tracker {a.tracker}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {events?.length ? (
        <div>
          <p className="font-medium text-brand-ink">Safepay webhooks</p>
          <ul className="mt-1 space-y-1 text-brand-gray">
            {events.map((e) => (
              <li key={e.id}>
                {formatStudioDateTime(e.received_at)} · {e.event_type ?? "event"} ·{" "}
                <span className={e.signature_valid ? "text-brand-success-strong" : "text-brand-error-strong"}>
                  {e.signature_valid ? "signature verified" : "signature INVALID, ignored"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
