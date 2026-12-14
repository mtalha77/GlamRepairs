"use client";

import { useEffect, useState } from "react";
import PayByCardButton from "@/components/payments/PayByCardButton";
import { trackFunnel } from "@/lib/analytics/funnel";
import { trackMeta } from "@/lib/analytics/meta";
import { useFunnelStore } from "@/lib/funnel/useFunnelStore";
import { leadDisplayRef } from "@/lib/leads/displayRef";
import {
  formatRegionPrice,
  type FunnelPlanId,
  type PricingRegion,
} from "@/lib/pricing/regions";
function isPlanId(value: unknown): value is FunnelPlanId {
  return value === "free" || value === "clarity" || value === "transform";
}

/**
 * Payment block on /onboarding/complete.
 *
 * Card only (Safepay). Bank transfer and the signed /pay upload link are
 * no longer shown to clients on this screen.
 */
export default function PaymentDetails({ region }: { region: PricingRegion }) {
  const sessionId = useFunnelStore((state) => state.sessionId);
  const selectedPlan = useFunnelStore((state) => state.selectedPlan);
  const paymentOutcome = useFunnelStore((state) => state.paymentOutcome);
  const [liveCardAvailable, setLiveCardAvailable] = useState<boolean | null>(null);

  const reference = leadDisplayRef(sessionId);
  const planId = isPlanId(selectedPlan) ? selectedPlan : null;

  const due =
    planId && planId !== "free" && !paymentOutcome?.isGifted
      ? region.prices[planId]
      : 0;
  useEffect(() => {
    if (due > 0) trackMeta("InitiateCheckout", { value: due, currency: region.currency });
  }, [due, region.currency]);

  // Handover 81 Part 7: the in-funnel pay screen is the first pay page a
  // client sees. checkout_start, once per funnel session.
  useEffect(() => {
    if (due > 0 && sessionId) trackFunnel("checkout_start", { sessionId, plan: planId });
  }, [due, sessionId, planId]);

  useEffect(() => {
    if (!sessionId || paymentOutcome?.isGifted) return;
    let cancelled = false;
    fetch(`/api/payments/card-available?sessionId=${encodeURIComponent(sessionId)}`)
      .then((res) => res.json())
      .then((data: { cardAvailable?: boolean }) => {
        if (!cancelled) setLiveCardAvailable(Boolean(data.cardAvailable));
      })
      .catch(() => {
        if (!cancelled) setLiveCardAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId, paymentOutcome?.isGifted]);

  const cardAvailable = liveCardAvailable ?? Boolean(paymentOutcome?.cardAvailable);

  if (planId === "free") return null;

  if (paymentOutcome?.isGifted) {
    return (
      <section className="mt-6 rounded-2xl border-2 border-brand-light/70 bg-white px-4 py-4 text-left shadow-sm sm:mt-7 sm:px-5 sm:py-5">
        <h2 className="font-serif text-lg text-brand-primary sm:text-xl">
          Nothing to pay: this one is a gift
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-brand-ink sm:text-[0.9375rem]">
          Your assessment is covered. We&apos;ll be in touch by email once
          a practitioner has read your photographs.
        </p>
        {reference ? (
          <p className="mt-3 text-sm text-brand-gray">
            Your reference is{" "}
            <span className="font-mono text-brand-ink">{reference}</span>.
          </p>
        ) : null}
      </section>
    );
  }

  const amount =
    paymentOutcome?.amountDue ?? (planId ? formatRegionPrice(region, planId) : null);

  return (
    <section className="mt-6 rounded-2xl border-2 border-brand-light/70 bg-white px-4 py-4 text-left shadow-sm sm:mt-7 sm:px-5 sm:py-5">
      <h2 className="font-serif text-lg text-brand-primary sm:text-xl">
        Almost done. Here&apos;s how to pay
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-brand-ink sm:text-[0.9375rem]">
        {amount ? (
          <>
            Pay <strong className="font-semibold">{amount}</strong> securely by
            card. Your assessment starts as soon as it goes through.
          </>
        ) : (
          <>
            Pay securely by card. Your assessment starts as soon as it goes
            through.
          </>
        )}
      </p>

      {cardAvailable && sessionId ? (
        <div className="mt-4 rounded-xl border border-brand-primary/25 bg-brand-purple-soft/60 px-3.5 py-3.5">
          <PayByCardButton
            sessionId={sessionId}
            label={amount ? `Pay ${amount} by card` : "Pay by card"}
          />
          <p className="mt-2 text-center text-xs leading-relaxed text-brand-gray">
            Secure payment on Safepay.
          </p>
        </div>
      ) : null}

      {reference ? (
        <p className="mt-4 text-sm text-brand-gray">
          Your reference is{" "}
          <span className="font-mono text-brand-ink">{reference}</span>.
        </p>
      ) : null}

      <p className="mt-3 text-xs leading-relaxed text-brand-gray sm:text-[0.8125rem]">
        Have a credit with us?{" "}
        <a
          href="/account"
          className="font-medium text-brand-primary underline underline-offset-2"
        >
          Sign in to your account
        </a>{" "}
        and pay with it instead.
      </p>
    </section>
  );
}
