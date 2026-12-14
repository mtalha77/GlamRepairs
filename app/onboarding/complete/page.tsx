import type { Metadata } from "next";
import { Suspense } from "react";

import ThankYouStep from "@/components/onboarding/steps/ThankYouStep";
import { renderMarkdown } from "@/lib/blog/markdown";
import { getConsultationSettings } from "@/lib/consultation/slots";
import { getPlanSettings } from "@/lib/plans/planSettings";
import { getServerPricingRegion } from "@/lib/pricing/geo";
import { getTestSession } from "@/lib/testPortal/session";

// Suffix-free: the root layout template appends "| GlamRepairs".
export const metadata: Metadata = {
  title: "Complete your assessment",
  description: "Pay by card to submit your skin assessment, or view your confirmation.",
};

/**
 * HANDOVER-9 §1 — the payment amount shown here has to be the one this
 * visitor was quoted, so the region is resolved per request. That read of
 * cookies()/headers() is also what keeps this route out of the static
 * cache, same as /pricing (see PricingSection.tsx).
 */
export default async function OnboardingCompletePage() {
  const [region, planSettings, consultation, test] = await Promise.all([
    getServerPricingRegion(),
    getPlanSettings(),
    getConsultationSettings(),
    getTestSession(),
  ]);
  // Handover 63 — no consultation in a test session; a "mark paid" button
  // stands in for the bank transfer instead.
  const videoPlans = Object.fromEntries(
    Object.values(planSettings)
      .filter((plan) => plan.includesVideoCall && !test)
      .map((plan) => [plan.planKey, plan.videoMinutes ?? 15]),
  );
  return (
    <Suspense fallback={null}>
      <ThankYouStep
        region={region}
        testMode={Boolean(test)}
        consultation={{
          videoPlans,
          guidelinesHtml: consultation.guidelinesMarkdown
            ? renderMarkdown(consultation.guidelinesMarkdown)
            : "",
        }}
      />
    </Suspense>
  );
}
