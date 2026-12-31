"use client";

import Image from "next/image";
import Link from "next/link";
import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";
import Glass from "@/components/design/Glass";
import SectionHeading, { Em } from "@/components/design/SectionHeading";
import ShareSkinStepImage from "@/components/home/ShareSkinStepImage";
import { SAMPLE_SECTIONS } from "@/lib/sample/sampleAssessment";

const steps = [
  {
    image: "/images,svgs/woman-hand-.webp",
    alt: "Hands holding a phone with skin concern tags for acne scars, pimples, and blackheads",
    number: "01",
    title: "Share your Skin",
    description:
      "Fill out your skin intake form and upload clear photos of your concern areas, from your phone, in one sitting.",
  },
  {
    image: "/images,svgs/face_pimples.webp",
    alt: "Close-up face photo with annotation markers for sebaceous filaments, pustules, papules, and acne scars",
    number: "02",
    title: "Practitioner Review",
    description:
      "Our Certified Aesthetics Practitioner reviews your submission by hand: no AI shortcuts, no automated reports.",
  },
  {
    image: "/images,svgs/men_face_pimple.webp",
    alt: "Side profile with personalized skincare guidance for moisture, cleansing, and product recommendations",
    number: "03",
    title: "Your Personalized Plan",
    description:
      "Receive a detailed skin report, a step-by-step routine, ingredient and product-type guidance tailored to your skin, and check-ins at two and four weeks.",
  },
];

/*
 * HOTFIX-41 §2 — "What we do" and "What you get" are one section.
 *
 * They were two sections, 2,005px and 1,940px tall at 375px, four sections
 * apart, describing the same process twice: both opened with a paragraph
 * about sharing photos and receiving a personalised plan. What "What you
 * get" had that this did not was the progress-tracking detail and the
 * before/after, so those two moved here. What did not move carried nothing
 * new: a card of concern pills already shown in the Skin Concerns section
 * and on step 01's image, and a "Skin Analysis" card that was a tagline and
 * a fourth identical CTA.
 */
// Handover 87 §3.5: only what the Transform plan lists (plan_features).
const progressItems = [
  "Morning and evening routine",
  "Week-by-week expectations",
  "Check-ins at two and four weeks",
  "Options across price ranges",
];

// The sample report's own section titles, so the card can never drift from it.
const sampleSections = SAMPLE_SECTIONS.map((section) => section.title);

const weeks = [
  { label: "Week 1", className: "left-[3.7%] top-[49.3%] -rotate-[55deg]" },
  { label: "Week 2", className: "left-[21.2%] top-[12.3%] -rotate-[33deg]" },
  { label: "Week 3", className: "left-1/2 top-0" },
  { label: "Week 4", className: "left-[79.3%] top-[12.3%] rotate-[33deg]" },
  { label: "Check-in", className: "left-[95.4%] top-[49.3%] rotate-[55deg]" },
];

export default function WhatWeDoSection() {
  return (
    <section className="section-y">
      <div className="content-wrap">
        <AnimatedSlideIn direction="left">
          <SectionHeading
            title={
              <>
                What we <Em>do</Em>
              </>
            }
            lead="A real practitioner. Your real photos. A plan written for you."
          />
          <div className="type-body mt-4 max-w-2xl space-y-2 text-brand-gray">
            <p>
              You fill out a detailed intake form and share photos of your skin
              and concern areas. A certified aesthetics practitioner reviews
              everything manually. You receive a personalized assessment, a
              step-by-step routine, and check-ins at two and four weeks to
              see how your skin is responding.
            </p>
            <p>
              This is what a clinic visit should feel like. Minus the commute,
              the cost, and the wait.
            </p>
          </div>
        </AnimatedSlideIn>

        {/* Below `sm` each step is a row, a square thumbnail beside its
            text, instead of a full-width image above it: the three images
            alone were about 1,100px of a phone screen. */}
        <div className="mt-12 grid gap-8 lg:grid-cols-3">
          {steps.map((step, index) => (
            <AnimatedSlideIn
              key={step.number}
              direction="up"
              delay={index * 70}
            >
              <article className="grid grid-cols-[6.5rem_1fr] items-start gap-4 sm:block">
                {step.number === "01" ? (
                  <ShareSkinStepImage alt={step.alt} />
                ) : (
                  <div className="relative aspect-square w-full overflow-hidden rounded-2xl sm:aspect-[433/415] sm:rounded-3xl">
                    <Image
                      src={step.image}
                      alt={step.alt}
                      fill
                      sizes="(max-width: 1024px) 100vw, 400px"
                      className="object-cover"
                    />
                  </div>
                )}

                <div>
                  <p className="type-eyebrow text-brand-accent sm:mt-6">
                    {step.number}
                  </p>
                  <h3 className="type-card-title mt-2">
                    {step.title}
                  </h3>
                  <p className="type-body mt-2 text-brand-ink">
                    {step.description}
                  </p>
                </div>
              </article>
            </AnimatedSlideIn>
          ))}
        </div>

        {/* What you get — moved from the retired WhatYouGetSection. */}
        <div className="mt-16 grid gap-6 md:grid-cols-2">
          <Glass as="article" level={2} className="relative overflow-hidden p-6 sm:min-h-150 sm:p-8 sm:pb-0">
            <h3 className="type-card-title">
              Your first month
            </h3>
            <p className="type-body mt-2 max-w-sm text-brand-ink">
              A plan for the first four weeks, built around your skin concerns,
              with what to expect each week and a check-in at two and four
              weeks to see how your skin is responding.
            </p>
            <ul className="mt-6 space-y-2">
              {progressItems.map((item) => (
                <li key={item} className="flex items-center gap-4">
                  <span aria-hidden className="size-2 shrink-0 rounded-full bg-brand-accent" />
                  <span className="type-body text-brand-ink">
                    {item}
                  </span>
                </li>
              ))}
            </ul>

            {/* Weekly progress arc — decorative, and from `sm` only: on a
                phone it needs ~250px of empty card to clear the list. Capped
                at the width it was drawn for; in this two-column row the
                card is wider than it was, and an uncapped arc grew up into
                the list. */}
            <div
              aria-hidden
              className="pointer-events-none absolute bottom-0 left-1/2 hidden aspect-[1206/586] w-[109%] max-w-118 -translate-x-1/2 sm:block"
            >
              <Image
                src="/svgs/wyg_arc2.svg"
                alt=""
                fill
                sizes="540px"
                className="object-contain object-bottom"
              />
              {weeks.map((w) => (
                <span
                  key={w.label}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 font-sans text-xs font-medium tracking-tight text-brand-ink/60 lg:text-xs ${w.className}`}
                >
                  {w.label}
                </span>
              ))}
              <div className="absolute right-[10%] top-[-34%] h-20 w-16 rotate-[31deg] overflow-hidden rounded-lg border-2 border-white shadow-sm">
                <Image
                  src="/images,svgs/wyg_routine.webp"
                  alt="Woman pressing her fingertips to her forehead and nose"
                  fill
                  sizes="90px"
                  className="object-cover"
                />
              </div>
            </div>
          </Glass>

          {/* Handover 87 §3.5: this was a before/after whose own alt text
              said the freckles were retouched out, beside "Real results".
              It is now the real thing a visitor can check: a full sample
              assessment, published as written. */}
          <Glass as="article" level={2} className="flex flex-col justify-between p-6 sm:min-h-150 sm:p-8">
            <div>
              <h3 className="type-card-title">
                Read one before you pay
              </h3>
              <p className="type-body mt-2 max-w-md text-brand-ink">
                A full sample assessment, start to finish, in the same structure
                and length as the one you would receive.
              </p>
              <ol className="mt-6 space-y-2">
                {sampleSections.map((title, i) => (
                  <li key={title} className="flex items-baseline gap-4">
                    <span className="type-small font-semibold tabular-nums text-brand-accent">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="type-body text-brand-ink">{title}</span>
                  </li>
                ))}
              </ol>
            </div>
            <Link
              href="/sample-assessment"
              className="btn-ghost mt-8 w-fit"
            >
              Read the sample assessment
              <span aria-hidden>→</span>
            </Link>
          </Glass>
        </div>
      </div>
    </section>
  );
}
