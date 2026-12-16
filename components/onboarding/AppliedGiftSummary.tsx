"use client";

import { useEffect } from "react";

import { checkGiftCodeAction } from "@/lib/gifts/checkCodeAction";
import { useFunnelStore } from "@/lib/funnel/useFunnelStore";
import { formatMoney } from "@/lib/pricing/money";
import { formatPlanPrice, type PublicPlan } from "@/lib/plans/plansPublic";

/**
 * Shows the applied coupon under the plan list: code, amount cut, amount due.
 * Discount % is display-only; the database still prices from the code row.
 */
export function giftAmounts(plan: PublicPlan, discountPct: number) {
  const listMajor = plan.price;
  const dueMajor = Math.round(listMajor * (1 - discountPct / 100) * 100) / 100;
  const cutMajor = Math.round((listMajor - dueMajor) * 100) / 100;
  const factor = 10 ** plan.minorUnits;
  return {
    listLabel: formatPlanPrice(plan),
    cutLabel: formatMoney(
      Math.round(cutMajor * factor),
      plan.currency,
      plan.minorUnits,
      plan.regionCode,
    ),
    dueLabel: formatMoney(
      Math.round(dueMajor * factor),
      plan.currency,
      plan.minorUnits,
      plan.regionCode,
    ),
    dueMajor,
    fullyCovered: dueMajor <= 0,
  };
}

type Props = {
  paidPlan: PublicPlan;
};

export default function AppliedGiftSummary({ paidPlan }: Props) {
  const giftCode = useFunnelStore((s) => s.giftCode);
  const giftDiscountPct = useFunnelStore((s) => s.giftDiscountPct);
  const setGiftCode = useFunnelStore((s) => s.setGiftCode);

  // Resume / old localStorage may have a code without the display %.
  useEffect(() => {
    if (!giftCode || giftDiscountPct != null) return;
    let cancelled = false;
    void (async () => {
      const result = await checkGiftCodeAction(giftCode);
      if (cancelled) return;
      if (result.code) setGiftCode(result.code, result.discountPct);
      else setGiftCode(null);
    })();
    return () => {
      cancelled = true;
    };
  }, [giftCode, giftDiscountPct, setGiftCode]);

  if (!giftCode) return null;

  const pct = giftDiscountPct ?? 100;
  const amounts = giftAmounts(paidPlan, pct);

  return (
    <div className="mt-4 rounded-2xl border border-brand-primary/30 bg-brand-lavender/20 px-4 py-3.5 text-sm text-brand-ink">
      <div className="flex items-start justify-between gap-3">
        <p>
          <span className="text-brand-gray">Coupon </span>
          <strong className="font-mono font-medium tracking-wide">{giftCode}</strong>
          <span className="text-brand-gray"> applied</span>
        </p>
        <button
          type="button"
          onClick={() => setGiftCode(null)}
          className="shrink-0 text-xs text-brand-primary underline underline-offset-2"
        >
          Remove
        </button>
      </div>

      <dl className="mt-3 space-y-1.5 border-t border-brand-primary/15 pt-3">
        <div className="flex justify-between gap-3">
          <dt className="text-brand-gray">{paidPlan.label} price</dt>
          <dd className="font-medium line-through decoration-brand-gray/70">
            {amounts.listLabel}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-brand-gray">Coupon saves</dt>
          <dd className="font-medium text-brand-success-strong">−{amounts.cutLabel}</dd>
        </div>
        <div className="flex justify-between gap-3 border-t border-brand-primary/15 pt-2 text-base">
          <dt className="font-semibold">You pay</dt>
          <dd className="font-serif text-xl font-semibold text-brand-light">
            {amounts.fullyCovered ? "Free" : amounts.dueLabel}
          </dd>
        </div>
      </dl>
    </div>
  );
}
