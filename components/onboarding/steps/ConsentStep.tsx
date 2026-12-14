"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import OnboardingShell from "@/components/onboarding/OnboardingShell";
import ConsultationPicker, { type PickerState } from "@/components/consultation/ConsultationPicker";
import { PREFERRED_PRACTITIONER_KEY } from "@/components/onboarding/ApplyPractitionerFromQuery";
import PractitionerChoice, { type ChoosablePractitioner } from "@/components/onboarding/PractitionerChoice";
import { formatSlot } from "@/lib/consultation/format";
import {
  ONBOARDING_FORM,
  ONBOARDING_PROGRESS,
} from "@/components/onboarding/onboardingConfig";
import { StepHeader, StepRequiredError } from "@/components/steps";
import { ONBOARDING_COMPLETE_UNLOCK } from "@/lib/funnel/funnelProgress";
import { useFunnelStore } from "@/lib/funnel/useFunnelStore";
import {
  useStepAnswer,
  useStepRequiredError,
} from "@/lib/funnel/useStepAnswer";
import { openWhatsAppWithMessage } from "@/lib/funnel/shareWhatsApp";
import { buildWhatsAppBookingSummaryText } from "@/lib/funnel/whatsapp";
import { CONSENT_POINTS, CONSENT_VERSION } from "@/lib/legal/consent";
import { submitLead } from "@/lib/leads/submitLead";
import { leadDisplayRef } from "@/lib/leads/displayRef";
import { trackFunnel } from "@/lib/analytics/funnel";
import { buildPaymentLines } from "@/lib/leads/paymentDetails";
import {
  formatRegionPrice,
  priceForPlan,
  type PricingRegion,
} from "@/lib/pricing/regions";

type PlanId = "free" | "clarity" | "transform";

// HOTFIX-7 §1: names only — price comes from the region prop, resolved
// server-side from country_pricing (through plans_public). Never hardcode it here again.
const PLAN_NAMES: Record<PlanId, string> = {
  free: "Free",
  clarity: "Clarity",
  transform: "Transform",
};

type ConsentContextValue = {
  privateReview: boolean;
  /**
   * HOTFIX-7 §3: renamed from consentMarketing. That name asserted the
   * opposite of what the checkbox says ("I agree that my photos will NOT
   * be used for marketing") — a filter for consentMarketing = true would
   * have emailed exactly the people who declined. See lib/studio/answers.ts
   * and lib/funnel/formatBookingSummary.ts for the matching label fix.
   */
  photoMarketingRestriction: boolean;
  setPrivateReview: (value: boolean) => void;
  setPhotoMarketingRestriction: (value: boolean) => void;
  canSubmit: boolean;
  isSubmitting: boolean;
  onSubmit: () => void;
  /** HANDOVER-50 — null when the selected plan has no video call. */
  consultation: {
    minutes: number;
    guidelinesHtml: string;
    sessionId: string;
    fullName: string;
    email: string;
    selectedPlan: string | null;
    onStateChange: (state: PickerState) => void;
    error: string | undefined;
  } | null;
  practitioners: ChoosablePractitioner[];
  freePlan: boolean;
};

const ConsentContext = createContext<ConsentContextValue | null>(null);

function useConsent() {
  const context = useContext(ConsentContext);
  if (!context) {
    throw new Error("useConsent must be used within ConsentStep");
  }
  return context;
}

function ConsentCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3.5 transition-colors sm:gap-3.5 sm:px-5 sm:py-4 ${
        checked
          ? "border-brand-light bg-brand-light text-white"
          : "border-brand-border-light/60 bg-white text-brand-ink hover:border-brand-lavender"
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
      />
      <span
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border ${
          checked
            ? "border-white bg-white text-brand-light"
            : "border-brand-light bg-white text-transparent"
        }`}
      >
        <svg
          aria-hidden
          viewBox="0 0 10 8"
          className="h-2 w-2.5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M1 4.2L3.5 6.7L9 1.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="text-sm leading-relaxed sm:text-[0.9375rem]">{label}</span>
    </label>
  );
}

function ConsentFooter({ backHref }: { backHref: string }) {
  const { canSubmit, isSubmitting, onSubmit } = useConsent();
  const requestStepValidation = useFunnelStore(
    (state) => state.requestStepValidation,
  );

  return (
    <div className="flex items-center justify-between gap-4">
      <Link
        href={backHref}
        aria-label="Go back"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-brand-border-light bg-white text-brand-gray shadow-sm transition-opacity hover:opacity-80"
      >
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="h-4 w-4"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M10 3L5 8L10 13"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </Link>

      {canSubmit ? (
        <button
          type="button"
          onClick={onSubmit}
          disabled={isSubmitting}
          className="subscribe-fill-btn flex-1 rounded-full bg-brand-light px-6 py-3 text-center text-xs font-normal tracking-[0.08em] text-white disabled:cursor-wait disabled:opacity-70 sm:py-3.5 sm:text-sm"
        >
          {isSubmitting ? "Sending…" : "Agree & Send on WhatsApp"}
        </button>
      ) : (
        <button
          type="button"
          onClick={requestStepValidation}
          className="subscribe-fill-btn flex-1 rounded-full bg-brand-light px-6 py-3 text-center text-xs font-normal tracking-[0.08em] text-white sm:py-3.5 sm:text-sm"
        >
          Agree &amp; Send on WhatsApp
        </button>
      )}
    </div>
  );
}

function ConsentContent() {
  const {
    privateReview,
    photoMarketingRestriction,
    setPrivateReview,
    setPhotoMarketingRestriction,
    consultation,
    practitioners,
    freePlan,
  } = useConsent();
  const chosen = useFunnelStore((s) => s.answers[PREFERRED_PRACTITIONER_KEY]);
  const chosenSlug = typeof chosen === "string" && practitioners.some((p) => p.slug === chosen) ? chosen : null;
  const privateReviewError = useStepRequiredError(
    !privateReview,
    "This consent is required.",
  );
  const photoMarketingRestrictionError = useStepRequiredError(
    !photoMarketingRestriction,
    "This consent is required.",
  );

  return (
    <div>
      <PractitionerChoice practitioners={practitioners} freePlan={freePlan} />
      {consultation ? (
        <div className="mb-8">
          <ConsultationPicker
            key={chosenSlug ?? "any"}
            practitioner={chosenSlug}
            mode="funnel"
            sessionId={consultation.sessionId}
            fullName={consultation.fullName}
            email={consultation.email}
            selectedPlan={consultation.selectedPlan}
            minutes={consultation.minutes}
            guidelinesHtml={consultation.guidelinesHtml}
            onStateChange={consultation.onStateChange}
          />
          <StepRequiredError id="consultation-time-error" message={consultation.error} />
        </div>
      ) : null}
      <StepHeader
        title="Consent and trust"
        subtitle="Your privacy matters. You're in control of your photos and data."
        subtitleClassName="mt-2 text-sm leading-relaxed text-brand-ink sm:mt-2.5 sm:text-[0.9375rem]"
      />

      {/* HANDOVER-58 Part 2 — what the client is agreeing to, before they
          agree. Versioned in lib/legal/consent.ts. */}
      <ul className="mt-6 space-y-2.5 rounded-2xl border border-brand-border-light/60 bg-white px-4 py-4 sm:mt-7 sm:px-5">
        {CONSENT_POINTS.map((point) => (
          <li key={point.lead} className="text-[0.8125rem] leading-relaxed text-brand-gray sm:text-sm">
            <span className="font-medium text-brand-ink">{point.lead}</span>
            {point.rest}
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-3 sm:mt-5 sm:space-y-3.5">
        <div>
          <ConsentCheckbox
            checked={privateReview}
            onChange={setPrivateReview}
            label="I understand that my photos and information will be reviewed privately by our Certified Aesthetics Practitioner."
          />
          <StepRequiredError
            id="consent-private-review-error"
            message={privateReviewError}
          />
        </div>
        <div>
          <ConsentCheckbox
            checked={photoMarketingRestriction}
            onChange={setPhotoMarketingRestriction}
            label="I agree that my photos will not be used for marketing or shared publicly without my separate written consent."
          />
          <StepRequiredError
            id="consent-marketing-error"
            message={photoMarketingRestrictionError}
          />
        </div>
      </div>

      <p className="mt-5 text-xs leading-relaxed text-brand-gray sm:mt-6 sm:text-[0.8125rem]">
        After you agree, we&apos;ll open WhatsApp with all your answers and selected plan
        ready to send.
      </p>
    </div>
  );
}

type ConsentStepProps = {
  backHref?: string;
  nextHref?: string;
  region: PricingRegion;
  /** HANDOVER-50 — plans with a video call (plan → minutes) and the guidelines. */
  consultation?: { videoPlans: Record<string, number>; guidelinesHtml: string };
  /** Public practitioners, recommended first, for the paid plan's choice. */
  practitioners?: ChoosablePractitioner[];
};

export default function ConsentStep({
  backHref = `/onboarding/step/${ONBOARDING_FORM.consent - 1}`,
  nextHref = "/onboarding/complete",
  region,
  consultation,
  practitioners = [],
}: ConsentStepProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [privateReview, setPrivateReview] = useStepAnswer<boolean>(
    "onboarding.consentPrivateReview",
    false,
  );
  const [photoMarketingRestriction, setPhotoMarketingRestriction] =
    useStepAnswer<boolean>("onboarding.photoMarketingRestriction", false);
  const ensureSessionId = useFunnelStore((state) => state.ensureSessionId);
  const sessionId = useFunnelStore((state) => state.sessionId);
  const selectedPlan = useFunnelStore((state) => state.selectedPlan);
  const storeName = useFunnelStore((state) => state.fullName);
  const storeEmail = useFunnelStore((state) => state.email);
  const setAnswer = useFunnelStore((state) => state.setAnswer);
  const [picker, setPicker] = useState<PickerState>({ required: false, held: null });
  const videoMinutes = selectedPlan ? consultation?.videoPlans[selectedPlan] : undefined;
  const needsTime = videoMinutes !== undefined && picker.required && !picker.held;
  const timeError = useStepRequiredError(needsTime, "Please choose a consultation time.");
  const canSubmit = privateReview && photoMarketingRestriction && !needsTime;

  // A session id must exist before the picker can hold anything.
  useEffect(() => {
    if (videoMinutes !== undefined) ensureSessionId();
  }, [videoMinutes, ensureSessionId]);

  const onPickerState = useCallback(
    (state: PickerState) => {
      setPicker(state);
      // Carried into the WhatsApp summary and the studio's answer list.
      setAnswer("onboarding.consultationTime", state.held ? formatSlot(state.held.startsAt) : null);
    },
    [setAnswer],
  );
  const unlockFlowStep = useFunnelStore((state) => state.unlockFlowStep);

  const onSubmit = async () => {
    if (!canSubmit || isSubmitting) return;

    setIsSubmitting(true);
    ensureSessionId();
    // The wording on screen right now, recorded on the lead by insertLead.
    setAnswer("onboarding.consentVersion", CONSENT_VERSION);

    const store = useFunnelStore.getState();
    const planId = store.selectedPlan as PlanId | null;
    const planName = planId ? PLAN_NAMES[planId] : undefined;
    const planPrice = planId ? formatRegionPrice(region, planId) : undefined;

    const photos = Array.isArray(store.answers["onboarding.photos"])
      ? (store.answers["onboarding.photos"] as (string | null)[])
      : [];
    const photoDataUrls = photos.filter(
      (item): item is string =>
        typeof item === "string" && item.startsWith("data:"),
    );
    if (
      photoDataUrls.length === 0 &&
      typeof store.answers["booking.selfie"] === "string" &&
      store.answers["booking.selfie"].startsWith("data:")
    ) {
      photoDataUrls.push(store.answers["booking.selfie"]);
    }

    // Storage upload happens regardless — the funnel needs the photos on the
    // lead row. The result's image URLs are never fed into the WhatsApp
    // message below (see formatBookingSummary.ts for why).
    const submitResult = await submitLead({
      sessionId: store.sessionId,
      fullName: store.fullName || String(store.answers["onboarding.firstName"] ?? ""),
      email: store.email || String(store.answers["onboarding.email"] ?? ""),
      selectedPlan: store.selectedPlan,
      planName,
      planPrice,
      // HOTFIX-7 §1 — record what was quoted, not a server-side re-guess.
      pricingRegion: region.code,
      currency: region.currency,
      listPrice: planId ? priceForPlan(region, planId) : undefined,
      selfieDataUrl: photoDataUrls[0] ?? null,
      photoDataUrls,
      answers: store.answers,
      // HANDOVER-20 Part 2 — the trigger validates and redeems this.
      giftCode: store.giftCode,
      markTest: store.markTest,
    });

    /*
     * HANDOVER-9 §1 — the bank details travel with the summary so the client
     * has them in their own chat history, not just on a screen they are
     * about to navigate away from.
     *
     * HANDOVER-28 §1.1 — this is one of the four places the block must not
     * reach a gifted client, and it is the worst of them to get wrong: a
     * WhatsApp message cannot be unsent, so an account number and an IBAN
     * sent to someone who owes nothing sits in their chat permanently.
     *
     * Gated on what the SERVER returned, not on `store.giftCode`. A typed
     * code that turned out invalid leaves the lead at full price, and that
     * client does need the transfer details.
     */
    const showBank =
      submitResult?.ok === true
        ? submitResult.payment.showBankDetails
        : planId !== "free";
    if (submitResult?.ok === true) {
      store.setPaymentOutcome(submitResult.payment);
      // GA4 only: the stored assessment_submit is written by /api/leads.
      trackFunnel("assessment_submit", { sessionId: store.sessionId, plan: store.selectedPlan });
    }

    const reference = leadDisplayRef(store.sessionId);
    const paymentLines =
      planId && planId !== "free" && showBank
        ? buildPaymentLines({ amount: planPrice, reference })
        : null;

    const message = buildWhatsAppBookingSummaryText({
      answers: store.answers,
      fullName: store.fullName || String(store.answers["onboarding.firstName"] ?? ""),
      email: store.email || String(store.answers["onboarding.email"] ?? ""),
      sessionId: store.sessionId,
      selectedPlan: store.selectedPlan,
      planName: planName ?? null,
      planPrice: planPrice ?? null,
      paymentLines,
    });

    unlockFlowStep("onboarding", ONBOARDING_COMPLETE_UNLOCK);
    store.setPlanPreselected(false);
    openWhatsAppWithMessage(message);
    setIsSubmitting(false);
    router.push(nextHref);
  };

  return (
    <ConsentContext.Provider
      value={{
        privateReview,
        photoMarketingRestriction,
        setPrivateReview,
        setPhotoMarketingRestriction,
        canSubmit,
        isSubmitting,
        onSubmit,
        practitioners,
        freePlan: selectedPlan === "free",
        consultation:
          videoMinutes !== undefined && sessionId
            ? {
                minutes: videoMinutes,
                guidelinesHtml: consultation?.guidelinesHtml ?? "",
                sessionId,
                fullName: storeName || String(useFunnelStore.getState().answers["onboarding.firstName"] ?? ""),
                email: storeEmail || String(useFunnelStore.getState().answers["onboarding.email"] ?? ""),
                selectedPlan,
                onStateChange: onPickerState,
                error: timeError,
              }
            : null,
      }}
    >
      <OnboardingShell
        currentStep={ONBOARDING_PROGRESS.consent}
        footer={<ConsentFooter backHref={backHref} />}
      >
        <ConsentContent />
      </OnboardingShell>
    </ConsentContext.Provider>
  );
}
