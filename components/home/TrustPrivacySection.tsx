"use client";

import Image from "next/image";
import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";
import Link from "next/link";
import { BOOKING_START_HREF } from "@/components/booking/bookingConfig";
import SectionHeading, { Em } from "@/components/design/SectionHeading";
import TrustPrivacyCard from "@/components/home/TrustPrivacyCard";

const cardTopOffsets = ["lg:-mt-20", "lg:-mt-12", "lg:-mt-4"] as const;

/**
 * HOTFIX-10 §3 — "Never Shared Publicly" was a copy-paste of the first
 * card's body, live on the homepage for every visitor. It now has its own
 * copy about not sharing or selling.
 *
 * ⚠️ Accuracy constraint, deliberately observed: every claim here has to be
 * true of the system as it stands today. The storage lockdown finished on
 * 25 September 2026 (HOTFIX-43): the assessment-photos bucket is private,
 * the anon read policy is gone, and photos are reached only through the
 * auth-gated /p/ route, which mints five-minute signed URLs. The first
 * card describes that access control. If the bucket is ever made public
 * again, this copy becomes false.
 */
const privacyCards = [
  {
    title: "Private & Secure Storage",
    description:
      "Your photos are only opened inside our practitioner portal, which requires a sign-in. Only the practitioner assigned to your case can view them.",
    icon: "/icons/guard_icon.svg",
  },
  {
    title: "Never Shared Publicly",
    description:
      "We never publish your photos, use them in marketing, or sell them. They are never attached to messages or shown to anyone outside the practitioner working on your case.",
    // HANDOVER-23 §1.2 — the one card with no artwork, which left the space
    // the layout reserves under the copy visibly empty next to the other two.
    illustration: "notShared" as const,
  },
  {
    title: "Deletion On Request",
    description:
      "After your report is delivered, you can request complete deletion of your photos from our system at any time.",
    icon: "/icons/bin_icon.svg",
  },
];

export default function TrustPrivacySection() {
  return (
    <section className="section-y relative">
      <div className="content-wrap">
        {/* The photograph is the large panel; the cards (level 2 glass) rise
            out of it. Heading in ink: the old cream-on-photo was below 3:1. */}
        <div className="relative aspect-[4/3] min-h-64 overflow-hidden rounded-4xl sm:aspect-[1440/668] sm:min-h-104">
          <Image
            src="/images,svgs/privacy_bubbles_bg.webp"
            alt=""
            fill
            sizes="(max-width: 1168px) 100vw, 1120px"
            className="-scale-x-100 object-cover object-center"
            priority={false}
          />
          <div className="absolute inset-0 p-6 sm:p-8 lg:p-12">
            <AnimatedSlideIn direction="left">
              <SectionHeading
                title={
                  <>
                    Trust <Em>and privacy</Em>
                  </>
                }
                lead={
                  <span className="hidden text-brand-ink sm:inline">
                    Your privacy is non-negotiable. You&apos;re sharing photos of your skin. We take that seriously.
                  </span>
                }
              />
            </AnimatedSlideIn>
          </div>
        </div>

        <div className="relative z-10 -mt-16 grid grid-cols-1 gap-16 px-0 sm:-mt-32 md:grid-cols-3 md:gap-6 lg:px-8">
          {privacyCards.map((card, index) => (
            <AnimatedSlideIn key={card.title} direction="up" delay={index * 70} className={cardTopOffsets[index]}>
              <TrustPrivacyCard {...card} />
            </AnimatedSlideIn>
          ))}
        </div>

        <AnimatedSlideIn direction="up" className="mx-auto mt-24 max-w-3xl text-center sm:mt-32">
          <h3 className="type-heading text-brand-ink">
            The consultation you&apos;ve been putting off, <Em>done in 24 hours.</Em>
          </h3>
          <Link href={BOOKING_START_HREF} className="btn-primary mt-8">
            Get my skin guidance
          </Link>
        </AnimatedSlideIn>
      </div>
    </section>
  );
}
