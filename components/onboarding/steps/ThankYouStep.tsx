"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import FunnelStepGuard from "@/components/funnel/FunnelStepGuard";
import OnboardingShell from "@/components/onboarding/OnboardingShell";
import { ONBOARDING_TOTAL_STEPS } from "@/components/onboarding/onboardingConfig";
import { getOnboardingFirstName } from "@/components/onboarding/onboardingStorage";
import PayByCardButton from "@/components/payments/PayByCardButton";
import TestMarkPaid from "@/components/testPortal/TestMarkPaid";
import ConsultationAfterSubmit from "@/components/consultation/ConsultationAfterSubmit";
import { StepHeader } from "@/components/steps";
import { ONBOARDING_COMPLETE_UNLOCK } from "@/lib/funnel/funnelProgress";
import { useFunnelStore } from "@/lib/funnel/useFunnelStore";
import { reportWithinPhrase } from "@/lib/leads/reportDeadline";
import type { PricingRegion } from "@/lib/pricing/regions";

/** Opens Safepay immediately — no intermediate payment card. */
function RedirectToSafepay({ testMode }: { testMode: boolean }) {
  const sessionId = useFunnelStore((state) => state.sessionId);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) {
      setError("We could not start payment. Go back and try again.");
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/payments/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          url?: string;
          message?: string;
        };
        if (cancelled) return;
        if (data.ok && data.url) {
          window.location.assign(data.url);
          return;
        }
        setError(data.message ?? "Card payment could not be started. Please try again.");
      } catch {
        if (!cancelled) {
          setError("Card payment could not be started. Check your connection and try again.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  return (
    <div className="text-center">
      <StepHeader
        title="Opening secure payment…"
        subtitle="You are being taken to Safepay to pay by card."
        titleClassName="mt-2 font-serif text-[1.75rem] leading-tight text-brand-ink sm:text-[2rem]"
        subtitleClassName="mt-2 text-sm font-normal text-brand-ink sm:text-[0.9375rem]"
      />
      {error ? (
        <div className="mt-6">
          <p role="alert" className="text-sm text-brand-error-strong">
            {error}
          </p>
          <button
            type="button"
            className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand-primary px-6 text-sm font-semibold text-white"
            onClick={() => {
              setError(null);
              window.location.reload();
            }}
          >
            Try again
          </button>
        </div>
      ) : null}
      {testMode ? <TestMarkPaid /> : null}
    </div>
  );
}

const nextSteps = [
  {
    number: "1",
    title: "Expert review",
    description: "Our certified practitioner reviews your photos and intake form",
  },
  {
    number: "2",
    title: "Personalized report",
    description: "Your personalized skin report is prepared",
  },
  {
    number: "3",
    title: "Report delivery",
    description: "You receive your report + routine within your plan's timeframe",
  },
  {
    number: "4",
    title: "Follow-up scheduled",
    description: "Your follow-up check-in is scheduled automatically",
  },
] as const;

function SuccessIcon() {
  return (
    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-success text-white sm:h-[4.5rem] sm:w-[4.5rem]">
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="h-8 w-8 sm:h-9 sm:w-9"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M6 12.5L10 16.5L18 7.5"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function ContactNotice() {
  return (
    <div className="mx-auto mt-5 flex items-start gap-3 rounded-2xl bg-white px-4 py-3.5 text-left shadow-sm sm:mt-6 sm:gap-3.5 sm:px-5 sm:py-4">
      <span
        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-lavender/40 text-brand-gray"
        aria-hidden
      >
        <svg
          viewBox="0 0 24 24"
          className="h-[1.125rem] w-[1.125rem]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M7 9.5H17M7 13H13M6 19L7.5 15.5H18C19.1 15.5 20 14.6 20 13.5V7.5C20 6.4 19.1 5.5 18 5.5H6C4.9 5.5 4 6.4 4 7.5V17C4 18.1 4.9 19 6 19Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <p className="text-sm leading-relaxed text-brand-gray sm:text-[0.9375rem]">
        We&apos;ll reach out via the contact details you provided. Keep an eye
        on your email.
      </p>
    </div>
  );
}

function subscribeToNothing() {
  return () => {};
}

function getServerFirstName() {
  return "";
}

type ThankYouStepProps = {
  currentStep?: number;
  region: PricingRegion;
  consultation?: { videoPlans: Record<string, number>; guidelinesHtml: string };
  testMode?: boolean;
};

/**
 * After consent / Safepay return:
 * - unpaid → open Safepay
 * - ?paid=1 → thank you
 * - ?failed=1 → failed message on this same page + retry
 * - free / gift → thank you
 */
export default function ThankYouStep({
  currentStep = ONBOARDING_TOTAL_STEPS,
  region: _region,
  consultation,
  testMode = false,
}: ThankYouStepProps) {
  const searchParams = useSearchParams();
  const paidParam = searchParams.get("paid") === "1";
  const failedParam = searchParams.get("failed") === "1";
  const sessionId = useFunnelStore((state) => state.sessionId);
  const selectedPlan = useFunnelStore((state) => state.selectedPlan);
  const paymentOutcome = useFunnelStore((state) => state.paymentOutcome);

  const needsPayment =
    selectedPlan !== "free" &&
    !paymentOutcome?.isGifted &&
    paymentOutcome?.showBankDetails !== false;

  const showThankYou = paidParam || (!needsPayment && !failedParam);

  const firstName = useSyncExternalStore(
    subscribeToNothing,
    getOnboardingFirstName,
    getServerFirstName,
  );

  if (failedParam) {
    return (
      <>
        <FunnelStepGuard flow="onboarding" step={ONBOARDING_COMPLETE_UNLOCK} />
        <OnboardingShell
          currentStep={currentStep}
          progressCompleted
          footer={
            <Link
              href="/"
              className="subscribe-fill-btn min-h-12 block w-full rounded-full border border-brand-border-light bg-white px-6 py-3 text-center text-xs font-normal uppercase tracking-[0.08em] text-brand-ink sm:py-3.5 sm:text-sm"
            >
              Back to Home
            </Link>
          }
        >
          <div className="text-center">
            <StepHeader
              title="Payment did not go through"
              subtitle="Nothing was charged. You can try again with the same or a different card."
              titleClassName="mt-2 font-serif text-[1.75rem] leading-tight text-brand-ink sm:text-[2rem]"
              subtitleClassName="mt-2 text-sm font-normal text-brand-ink sm:text-[0.9375rem]"
            />
            {sessionId ? (
              <div className="mt-6">
                <PayByCardButton sessionId={sessionId} label="Try payment again" />
              </div>
            ) : (
              <p className="mt-6 text-sm text-brand-gray">
                Open your assessment from the start, or reply to your confirmation email for help.
              </p>
            )}
            {testMode ? <TestMarkPaid /> : null}
          </div>
        </OnboardingShell>
      </>
    );
  }

  if (!showThankYou) {
    return (
      <>
        <FunnelStepGuard flow="onboarding" step={ONBOARDING_COMPLETE_UNLOCK} />
        <OnboardingShell currentStep={currentStep} progressCompleted showProgress={false}>
          <RedirectToSafepay testMode={testMode} />
        </OnboardingShell>
      </>
    );
  }

  const headline = firstName ? `Thank you, ${firstName}!` : "Thank you!";
  const doneSubtitle = paidParam
    ? "Your payment is confirmed and your assessment has been submitted."
    : paymentOutcome?.isGifted
      ? "Your gifted assessment has been submitted."
      : "Your assessment has been submitted.";

  return (
    <>
      <FunnelStepGuard flow="onboarding" step={ONBOARDING_COMPLETE_UNLOCK} />
      <OnboardingShell
        currentStep={currentStep}
        progressCompleted
        footer={
          <Link
            href="/"
            className="subscribe-fill-btn min-h-12 block w-full rounded-full bg-brand-light px-6 py-3 text-center text-xs font-normal uppercase tracking-[0.08em] text-white sm:py-3.5 sm:text-sm"
          >
            Back to Home
          </Link>
        }
      >
        <div className="text-center">
          <SuccessIcon />

          <StepHeader
            title={headline}
            subtitle={doneSubtitle}
            titleClassName="mt-5 font-serif text-[1.75rem] leading-tight text-brand-ink sm:mt-6 sm:text-[2rem]"
            subtitleClassName="mt-2 text-sm font-normal text-brand-ink sm:text-[0.9375rem]"
          />

          {consultation ? (
            <ConsultationAfterSubmit
              videoPlans={consultation.videoPlans}
              guidelinesHtml={consultation.guidelinesHtml}
            />
          ) : null}

          <p className="mx-auto mt-5 max-w-[20rem] text-sm leading-relaxed text-brand-gray sm:mt-6 sm:max-w-none sm:text-[0.9375rem]">
            Our certified practitioner will review your skin assessment and deliver your
            personalized report {reportWithinPhrase(selectedPlan)}.
          </p>

          <ContactNotice />

          <div className="mt-6 text-left sm:mt-7">
            <h2 className="text-base font-semibold text-brand-ink sm:text-[1.0625rem]">
              What happens next
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-3.5">
              {nextSteps.map((step) => (
                <article
                  key={step.number}
                  className="rounded-2xl bg-white px-3.5 py-3.5 shadow-sm sm:px-4 sm:py-4"
                >
                  <span className="text-lg font-medium leading-none text-brand-light sm:text-xl">
                    {step.number}
                  </span>
                  <h3 className="mt-2 text-sm font-semibold leading-snug text-brand-ink sm:text-[0.9375rem]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-brand-gray sm:text-[0.8125rem]">
                    {step.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </OnboardingShell>
    </>
  );
}
