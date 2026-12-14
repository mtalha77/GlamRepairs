"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import FunnelStepGuard from "@/components/funnel/FunnelStepGuard";
import ApplyPlanFromQuery from "@/components/onboarding/ApplyPlanFromQuery";
import ApplyPractitionerFromQuery from "@/components/onboarding/ApplyPractitionerFromQuery";
import OnboardingNav from "@/components/onboarding/OnboardingNav";
import OnboardingProgress from "@/components/onboarding/OnboardingProgress";
import { ONBOARDING_TOTAL_STEPS } from "@/components/onboarding/onboardingConfig";
import { useFunnelStore } from "@/lib/funnel/useFunnelStore";
import { useFunnelProgressSave } from "@/lib/funnel/useFunnelProgressSave";
import {
  countSkippedOnboardingStepsBefore,
  onboardingTotalStepsFor,
} from "@/lib/funnel/funnelProgress";
import { useOnboardingSkips } from "@/lib/funnel/useOnboardingSkips";
import { trackFunnel } from "@/lib/analytics/funnel";
import { trackMeta } from "@/lib/analytics/meta";

type OnboardingShellProps = {
  children: ReactNode;
  /** Progress-bar index — same as URL `/onboarding/step/N`. */
  currentStep?: number;
  totalSteps?: number;
  backHref?: string;
  nextHref?: string;
  onNext?: () => void;
  nextLabel?: string;
  footer?: ReactNode;
  showProgress?: boolean;
  progressCompleted?: boolean;
};

export default function OnboardingShell({
  children,
  currentStep,
  totalSteps = ONBOARDING_TOTAL_STEPS,
  backHref,
  nextHref,
  onNext,
  nextLabel,
  footer,
  showProgress = true,
  progressCompleted = false,
}: OnboardingShellProps) {
  const pathname = usePathname();
  const ensureSessionId = useFunnelStore((state) => state.ensureSessionId);
  useFunnelProgressSave();
  const skips = useOnboardingSkips();
  const showProgressBar = showProgress && typeof currentStep === "number";

  // HOTFIX-9 §1 — a user who skips the event-date step is walking a
  // 24-step funnel, so they should be counting down 24, not watching the
  // bar jump 20 → 22 out of 26 and wondering what it missed. Applies to
  // /onboarding/* only; the booking flow numbers itself separately.
  const isOnboarding = pathname.startsWith("/onboarding");
  const displayTotalSteps = isOnboarding
    ? onboardingTotalStepsFor(skips)
    : totalSteps;
  const displayCurrentStep =
    isOnboarding && typeof currentStep === "number"
      ? currentStep - countSkippedOnboardingStepsBefore(currentStep, skips)
      : currentStep;
  const showFooter = Boolean(
    footer || (typeof currentStep === "number" && backHref),
  );

  const funnelFlow = pathname.startsWith("/booking")
    ? ("booking" as const)
    : pathname.startsWith("/onboarding/step")
      ? ("onboarding" as const)
      : null;

  const guardStep = currentStep;

  /**
   * HANDOVER-11 §3.1 — which way the step content should enter.
   *
   * Derived during render, not in an effect, and deliberately so: the child
   * below is keyed on `pathname`, so it remounts the moment the step
   * changes. An effect runs *after* that mount, which would start the
   * animation in the old direction and then switch mid-flight. Adjusting
   * state during render is React's documented pattern for exactly this —
   * React re-renders before committing, so the child mounts already
   * carrying the right class. The `!==` guard is what stops it looping.
   */
  const [lastStep, setLastStep] = useState<number | null>(null);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  if (typeof currentStep === "number" && currentStep !== lastStep) {
    setDirection(lastStep !== null && currentStep < lastStep ? "back" : "forward");
    setLastStep(currentStep);
  }

  useEffect(() => {
    ensureSessionId();
    // The client's own timezone, so consultation emails can show their
    // local time beside PKT (audit, 29 October 2026). Recorded once.
    const store = useFunnelStore.getState();
    if (!store.answers["onboarding.timezone"]) {
      try {
        store.setAnswer("onboarding.timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
      } catch {
        // No Intl timezone support: emails simply show PKT alone.
      }
    }
  }, [ensureSessionId]);

  // Handover 64 Part 6.4: funnel milestones for Meta, each sent once per
  // session. No-ops until the Pixel id is configured.
  const email = useFunnelStore((state) => state.email);
  const phone = useFunnelStore((state) => state.phone);
  const selectedPlan = useFunnelStore((state) => state.selectedPlan);
  useEffect(() => {
    if (!isOnboarding || typeof currentStep !== "number") return;
    if (currentStep === 1) trackMeta("StartAssessment");
    if (currentStep >= 2 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) trackMeta("Lead", { email, phone });
    if (currentStep >= 3 && selectedPlan) trackMeta("PlanSelected");
  }, [isOnboarding, currentStep, email, phone, selectedPlan]);

  // Handover 81 Part 7: assessment_view when step 1 renders, and
  // assessment_start once the first answer is in (the client has moved past
  // step 1). Once per funnel session each; neither is a conversion.
  const funnelSessionId = useFunnelStore((state) => state.sessionId);
  useEffect(() => {
    if (!isOnboarding || typeof currentStep !== "number" || !funnelSessionId) return;
    if (currentStep === 1) trackFunnel("assessment_view", { sessionId: funnelSessionId });
    if (currentStep >= 2) trackFunnel("assessment_start", { sessionId: funnelSessionId, plan: selectedPlan });
  }, [isOnboarding, currentStep, funnelSessionId, selectedPlan]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-b from-brand-purple-soft via-white to-brand-lavender/30 px-4 py-10 sm:px-6">
      <Suspense fallback={null}>
        <ApplyPlanFromQuery />
        <ApplyPractitionerFromQuery />
      </Suspense>
      {funnelFlow && typeof guardStep === "number" && guardStep >= 1 ? (
        <FunnelStepGuard flow={funnelFlow} step={guardStep} />
      ) : null}
      <div className="onboarding-card w-full max-w-[28rem] rounded-[2rem] border border-brand-lavender/60 bg-gradient-to-b from-brand-purple-soft/80 via-white to-brand-lavender/20 px-7 pb-9 pt-8 shadow-sm sm:max-w-[32rem] sm:px-9 sm:pb-10 sm:pt-9">
        {showProgressBar && (
          <div className="mb-7 sm:mb-8">
            <OnboardingProgress
              currentStep={displayCurrentStep as number}
              totalSteps={displayTotalSteps}
              completed={progressCompleted}
            />
          </div>
        )}

        <div
          key={pathname}
          className={`relative z-20 onboarding-step-enter--${direction}`}
        >
          {children}
        </div>

        {showFooter && (
          <div className="relative z-0 mt-8 sm:mt-9">
            {footer ??
              (backHref ? (
                <OnboardingNav
                  backHref={backHref}
                  nextHref={nextHref}
                  onNext={onNext}
                  nextLabel={nextLabel}
                />
              ) : null)}
          </div>
        )}
      </div>
    </div>
  );
}
