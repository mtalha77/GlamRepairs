import Link from "next/link";

type OnboardingNavProps = {
  backHref?: string;
  nextHref?: string;
  onNext?: () => void;
  nextLabel?: string;
  backLabel?: string;
  isNextDisabled?: boolean;
};

export default function OnboardingNav({
  backHref,
  nextHref,
  onNext,
  nextLabel = "Next →",
  backLabel = "← Back",
  isNextDisabled = false,
}: OnboardingNavProps) {
  // HANDOVER-89: Next is the screen's one primary button; Back is a plain
  // 48px link beside it.
  const nextClasses = "btn-primary aria-disabled:pointer-events-none aria-disabled:opacity-60";

  return (
    <div className="flex items-center justify-between gap-4">
      {backHref ? (
        <Link
          href={backHref}
          className="inline-flex min-h-12 cursor-pointer items-center text-sm font-medium text-brand-gray transition-opacity hover:opacity-80"
        >
          {backLabel}
        </Link>
      ) : (
        <span className="text-sm font-medium text-transparent">{backLabel}</span>
      )}

      {nextHref ? (
        <Link href={nextHref} className={nextClasses} aria-disabled={isNextDisabled}>
          {nextLabel}
        </Link>
      ) : (
        <button
          type="button"
          onClick={onNext}
          disabled={isNextDisabled}
          className={nextClasses}
        >
          {nextLabel}
        </button>
      )}
    </div>
  );
}
