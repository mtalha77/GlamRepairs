/**
 * Single funnel: URL `/onboarding/step/N` matches progress bar `N/TOTAL`.
 * 20 steps after removing Improvement Goals (old step 14).
 */
export const ONBOARDING_FORM_STEPS = 20;

export const ONBOARDING_TOTAL_STEPS = ONBOARDING_FORM_STEPS;

/** @deprecated Use ONBOARDING_TOTAL_STEPS — kept so older imports don't break. */
export const ONBOARDING_INTRO_STEPS = 0;

export const ONBOARDING_PROGRESS = {
  welcome: 1,
  earlyPlanSelection: 2,
  program: 3,
  notAlone: 11,
  /** @deprecated Late plan confirmation removed; kept as alias of step 2. */
  planSelection: 2,
  consent: 20,
} as const;

/** Special step numbers (URL `/onboarding/step/N`). */
export const ONBOARDING_FORM = {
  welcome: 1,
  /**
   * Plan is chosen once here. The old late confirmation step was removed.
   * Skipped when the plan arrived from a pricing CTA (`?plan=`).
   */
  earlyPlanSelection: 2,
  /** @deprecated Same as earlyPlanSelection — late confirm card removed. */
  planSelection: 2,
  program: 3,
  notAlone: 11,
  treatmentFit: 12,
  specialEvent: 15,
  eventDate: 16,
  uploadPhotos: 18,
  consent: 20,
} as const;

/** Progress index = URL step (no offset). */
export function getFormStepProgress(formStep: number) {
  return formStep;
}

/**
 * Legacy URLs from longer funnels. Only numbers that no longer exist
 * are redirected — 1–20 are the live steps.
 */
export function mapLegacyOnboardingStep(stepNumber: number): number | null {
  if (stepNumber === 21) return 20;
  if (stepNumber === 22) return 20;
  if (stepNumber === 23) return 20;
  if (stepNumber === 24) return 20;
  if (stepNumber === 25) return 19;
  if (stepNumber === 26) return 20;
  if (stepNumber >= 27 && stepNumber <= 36) return ONBOARDING_FORM.consent;
  return null;
}
