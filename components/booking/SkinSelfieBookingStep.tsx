"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

import OnboardingShell from "@/components/onboarding/OnboardingShell";
import { resolveUnlockTarget } from "@/lib/funnel/funnelProgress";
import { fileToCompressedDataUrl } from "@/lib/funnel/image";
import { useFunnelStore } from "@/lib/funnel/useFunnelStore";

const selfieIllustration = "/images/funnel/selfie-illustration.webp";

type SkinSelfieBookingStepProps = {
  backHref: string;
  nextHref: string;
  currentStep: number;
  totalSteps: number;
};

export default function SkinSelfieBookingStep({
  backHref,
  nextHref,
  currentStep,
  totalSteps,
}: SkinSelfieBookingStepProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const savedSelfie = useFunnelStore(
    (state) => state.answers["booking.selfie"] as string | undefined,
  );
  const setAnswer = useFunnelStore((state) => state.setAnswer);
  const unlockFlowStep = useFunnelStore((state) => state.unlockFlowStep);
  const [photoPreview, setPhotoPreview] = useState<string | null>(
    savedSelfie ?? null,
  );

  const openCamera = () => {
    inputRef.current?.click();
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    // Immediate preview, then persist a compressed copy for the report.
    const previewUrl = URL.createObjectURL(file);
    setPhotoPreview(previewUrl);

    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      setAnswer("booking.selfie", dataUrl);
      setPhotoPreview(dataUrl);
      URL.revokeObjectURL(previewUrl);
    } catch {
      // Keep the object-URL preview if compression fails.
    }
  };

  return (
    <OnboardingShell
      currentStep={currentStep}
      totalSteps={totalSteps}
      footer={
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

          {photoPreview ? (
            <Link
              href={nextHref}
              onClick={() => {
                const target = resolveUnlockTarget("booking", nextHref);
                if (target !== null) unlockFlowStep("booking", target);
              }}
              className="subscribe-fill-btn rounded-full bg-brand-light px-10 py-3 text-xs font-normal uppercase tracking-[0.15em] text-white sm:px-12 sm:py-3.5 sm:text-sm"
            >
              Next
            </Link>
          ) : (
            <button
              type="button"
              onClick={openCamera}
              className="subscribe-fill-btn rounded-full bg-brand-light px-10 py-3 text-xs font-normal uppercase tracking-[0.15em] text-white sm:px-12 sm:py-3.5 sm:text-sm"
            >
              Take a selfie
            </button>
          )}
        </div>
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={handleFileChange}
      />

      <div>
        <div className="flex justify-center">
          <div className="relative aspect-[438/484] w-full max-w-[15.5rem] overflow-hidden rounded-2xl sm:max-w-[17.5rem]">
            {photoPreview ? (
              <Image
                src={photoPreview}
                alt="Your uploaded selfie"
                fill
                sizes="(max-width: 640px) 248px, 280px"
                className="object-cover"
                unoptimized
              />
            ) : (
              <Image
                src={selfieIllustration}
                alt="Smiling woman with a face scanning frame for skin analysis"
                fill
                sizes="(max-width: 640px) 248px, 280px"
                className="object-cover"
                priority
              />
            )}
          </div>
        </div>

        <header className="mt-6 sm:mt-7">
          <h1 className="font-serif text-[1.75rem] leading-snug text-brand-ink sm:text-[2rem]">
            Let&apos;s analyze your skin with a well-lit selfie
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-brand-gray sm:mt-4 sm:text-[0.9375rem]">
            It&apos;s safe: your selfie won&apos;t be visible to anyone
          </p>
        </header>
      </div>
    </OnboardingShell>
  );
}
