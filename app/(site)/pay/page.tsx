import type { Metadata } from "next";

import PayByCardButton from "@/components/payments/PayByCardButton";
import PaymentShell from "@/components/payments/PaymentShell";
import { leadDisplayRef } from "@/lib/leads/displayRef";
import TrackFunnelEvent from "@/components/analytics/TrackFunnelEvent";
import { cardEligibility, verifyCardPayLink } from "@/lib/payments/cardCheckout";
import { toMinorUnits } from "@/lib/payments/minorUnits";
import { leadForPay, payState } from "@/lib/payments/proof";
import { formatMoney } from "@/lib/pricing/money";
import { BUSINESS } from "@/lib/seo/site";

/**
 * /pay?l=<lead>&s=<signature>: card payment only (Safepay).
 * Bank transfer and screenshot upload are no longer offered here.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Pay for your assessment",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = { searchParams: Promise<{ l?: string; s?: string }> };

export default async function PayPage({ searchParams }: Props) {
  const { l = "", s = "" } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(l) || !verifyCardPayLink(l, s)) {
    return (
      <PaymentShell title="This payment link is not valid">
        <p>
          Please use the pay button on your confirmation page, or reply to your
          confirmation email and we will help.
        </p>
      </PaymentShell>
    );
  }

  const lead = await leadForPay(l);
  const state = payState(lead);
  if (state === "not_found") {
    return (
      <PaymentShell title="We could not find your assessment">
        <p>Write to {BUSINESS.email} and we will sort it out.</p>
      </PaymentShell>
    );
  }
  if (state === "paid") {
    return (
      <PaymentShell title="Payment confirmed">
        <p>
          Thank you. Your practitioner is writing your assessment, and your
          report arrives by email within 24 hours.
        </p>
      </PaymentShell>
    );
  }
  if (state === "nothing_to_pay") {
    return (
      <PaymentShell title="Nothing to pay">
        <p>
          Your assessment is covered. Your report arrives by email within 24
          hours.
        </p>
      </PaymentShell>
    );
  }

  const currency = (lead!.currency ?? "PKR").toUpperCase();
  let amount: string | null = null;
  try {
    amount = formatMoney(toMinorUnits(Number(lead!.final_price), currency), currency, 2);
  } catch {
    amount = null;
  }
  const reference = leadDisplayRef(lead!.session_id);
  const card = await cardEligibility(l);

  return (
    <PaymentShell title="Pay for your assessment">
      {/* Handover 81 Part 7: checkout_start, in the browser only. */}
      <TrackFunnelEvent event="checkout_start" leadId={l} s={s} />
      <div className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
        <p className="text-sm text-brand-gray">Amount</p>
        <p className="mt-1 font-serif text-3xl text-brand-ink">
          {amount ?? "See your confirmation email"}
        </p>
        <p className="mt-1 text-sm text-brand-gray">One payment, not a subscription.</p>
        {card.ok ? (
          <div className="mt-5">
            <PayByCardButton
              leadId={l}
              s={s}
              label={amount ? `Pay ${amount} by card` : "Pay by card"}
            />
            <p className="mt-2 text-center text-xs text-brand-gray">
              On Safepay&apos;s secure page. We never see your card details.
            </p>
          </div>
        ) : null}
        {reference ? (
          <p className="mt-4 text-sm text-brand-gray">
            Your reference is{" "}
            <span className="font-mono text-brand-ink">{reference}</span>.
          </p>
        ) : null}
      </div>
    </PaymentShell>
  );
}
