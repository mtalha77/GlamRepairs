import Image from "next/image";
import Link from "next/link";
import Glass from "@/components/design/Glass";
import OfferCountdown from "@/components/pricing/OfferCountdown";

import PlanFeatureList from "@/components/pricing/PlanFeatureList";
import { getOnboardingStartHref } from "@/lib/funnel/plans";
import {
  formatOfferEndDate,
  formatPlanPrice,
  PAID_PLAN_KEY,
  type PublicPlan,
} from "@/lib/plans/plansPublic";

const crownIcon = "/svgs/Group 2085660721.svg";

function CheckIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 12"
      className="mt-1 size-4 shrink-0 text-brand-success-strong"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M1 6.2L5.4 10.6L15 1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * One plan card, rendered entirely from a `plans_public` row — HANDOVER-27.
 *
 * ── Every string here used to be a literal ───────────────────────────────
 * The name, tagline, CTA, badge and all fourteen feature bullets came from
 * components/pricing/pricingPlans.ts, which is deleted. Only the price came
 * from the database, which is precisely the split that broke: repricing
 * Transform from 3,500 to 3,000 changed the number while the bullets still
 * described the old tier, and retiring Clarity left a card describing a plan
 * that no longer existed.
 *
 * `features` is now a flat ordered array of strings from `plan_features`.
 * It is not title/description pairs any more — the old shape existed so the
 * card could render "Title (description)", which is a formatting decision
 * that belongs in the copy, not in a schema.
 *
 * ── The CTA is derived, not authored ─────────────────────────────────────
 * Two plans with one paid option do not need two hand-written CTAs, and a
 * stored one is another string to forget. The free card says "try", the paid
 * card says "start" — that is the only distinction that was ever load-bearing.
 */
export default function PricingCard({
  plan,
  featured = false,
}: {
  plan: PublicPlan;
  /**
   * Visual dominance, not a data property — HANDOVER-27 §1.4 asks for the
   * paid card to dominate rather than for two cards to be stretched across
   * a grid built for three. The caller decides, because on /compare the
   * same card appears in a context where nothing should be featured.
   */
  featured?: boolean;
}) {
  const isPaid = plan.planKey === PAID_PLAN_KEY;
  const ctaHref = getOnboardingStartHref(plan.planKey);
  const cta = isPaid ? "Get my skin assessment" : "Try it free";

  /*
   * HANDOVER-89: the price card is the floating glass layer (level 3), one
   * surface, nothing stacked on it. The paid plan carries the purple ring
   * and the screen's one primary button; the free plan gets the ghost.
   */
  return (
    <Glass
      as="article"
      level={3}
      className={`flex h-full flex-col overflow-hidden ${featured ? "ring-2 ring-brand-primary" : ""}`}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h3 className="type-small rounded-full bg-brand-purple-soft px-4 font-serif italic text-brand-primary">
            {plan.label}
          </h3>
          {featured ? (
            <div className="inline-flex shrink-0 items-center gap-2">
              <Image src={crownIcon} alt="" width={23} height={20} className="h-5 w-auto" aria-hidden />
              <span className="rounded-full bg-brand-gold px-2 text-xs font-semibold leading-6 text-brand-ink">
                Everything included
              </span>
            </div>
          ) : null}
        </div>

        {/* Formatted by Intl from minor units (lib/pricing/money.ts), so the
            symbol sits where that currency puts it. One-time payments. */}
        <p className="type-display mt-4 text-brand-ink">
          {plan.price === 0 ? "Free" : formatPlanPrice(plan)}
        </p>

        {/* HANDOVER-27 §1.3 — the end date, display only. Hiding the card is
            not the gate: ?plan=free is rejected at the funnel entry too. */}
        {plan.availableUntil && plan.currentlyOffered ? (
          <p className="type-small mt-2 font-medium text-brand-gold-ink">
            <OfferCountdown until={plan.availableUntil} label={`Free until ${formatOfferEndDate(plan.availableUntil)}.`} />
          </p>
        ) : null}

        {plan.tagline ? <p className="type-card-title mt-4">{plan.tagline}</p> : null}
      </div>

      <PlanFeatureList features={plan.features} icon={<CheckIcon />} />

      <div className="p-6">
        <Link href={ctaHref} className={`${isPaid ? "btn-primary" : "btn-ghost"} w-full`}>
          {cta}
        </Link>
      </div>
    </Glass>
  );
}
