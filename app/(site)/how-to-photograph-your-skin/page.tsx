import type { Metadata } from "next";
import Link from "next/link";

import Breadcrumbs, { type Crumb } from "@/components/seo/Breadcrumbs";
import JsonLd from "@/components/seo/JsonLd";
import { describePhotoCount, getPlanSettings } from "@/lib/plans/planSettings";
import { listOfferedPlans } from "@/lib/plans/plansPublic";
import { breadcrumbSchema, graph } from "@/lib/seo/schema";
import { canonicalOg, SITE } from "@/lib/seo/site";

/**
 * Handover 81 Part 6. How to take photographs a practitioner can read.
 *
 * Linked from the funnel's photo step, the confirmation email and the
 * barrier article. Every rule here matches what the upload step checks
 * (lib/funnel/photoCheck.ts: dark, soft, bright, compressed, colour cast,
 * flat light, screenshot, duplicate, not skin) and what /terms and /refunds
 * say makes a photograph unusable. Photo counts per plan are read from the
 * database, never typed.
 */

const TITLE = "How to photograph your skin for an assessment";
const DESCRIPTION =
  "Lighting, distance, angles and settings for skin photos a practitioner can read: no filters, no makeup, daylight from a window, and what makes a photo unusable.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...canonicalOg("/how-to-photograph-your-skin", { title: `${TITLE} | ${SITE.name}`, description: DESCRIPTION }),
};

export const revalidate = 3600;

const P = "leading-relaxed text-brand-gray";
const H2 = "font-[family-name:var(--font-playfair)] text-2xl text-brand-ink";
const LIST = `mt-3 list-disc space-y-1.5 pl-5 ${P}`;

/** The angles the upload step offers, in its order. */
const ANGLES = [
  ["Front", "Face the camera straight on, chin level, hair off your face."],
  ["Left and right side", "Turn your head so one cheek faces the camera fully. These show texture and marks the front view flattens."],
  ["Three-quarter left and right", "Halfway between front and side. This is where pigmentation along the cheekbone and jaw shows best."],
  ["From below", "Camera slightly under the chin, for the jawline and neck, where hormonal breakouts and dryness often sit."],
  ["Close-up of the concern", "If one area is the reason you came, add a close-up of it, sharp and in daylight."],
] as const;

/** What makes a photograph unusable, in plain words. Mirrors lib/funnel/photoCheck.ts. */
const UNUSABLE = [
  ["Too dark", "Shadows hide texture and make pigmentation look deeper than it is."],
  ["Out of focus", "If you cannot see individual pores when you zoom in, neither can we."],
  ["Beauty filter or smoothing on", "Smoothing removes exactly what a practitioner is looking for. Many camera apps turn it on by default."],
  ["Makeup, tinted sunscreen or a fresh active", "Coverage hides marks and redness; an acid or mask applied minutes ago changes how the skin looks."],
  ["Harsh sun or strong colour", "Direct sun bleaches detail; yellow bulbs or coloured light shift the tone of marks and redness."],
  ["Sent through a chat app", "Messaging apps compress photographs and blur fine detail. Upload the original from your camera roll."],
  ["A screenshot or an old photo", "We need your skin as it is now, taken for this assessment."],
  ["The concern is not in frame", "Hair, hands or the phone covering the area we need to see."],
] as const;

export default async function HowToPhotographYourSkinPage() {
  const [plans, settings] = await Promise.all([listOfferedPlans("PK"), getPlanSettings()]);
  const trail: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "How to photograph your skin", path: "/how-to-photograph-your-skin" },
  ];

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <JsonLd data={graph(breadcrumbSchema(trail))} />
      <Breadcrumbs trail={trail} className="mb-8" />
      <h1 className="font-[family-name:var(--font-playfair)] text-4xl leading-tight text-brand-ink">{TITLE}</h1>
      <p className="mt-4 text-lg leading-relaxed text-brand-gray">
        Your phone is enough. What matters is daylight, a steady hand and no filter. Five minutes by a window gives a
        practitioner far more to read than an expensive camera in bad light.
      </p>

      <div className="mt-12 space-y-10">
        <section>
          <h2 className={H2}>Before you start</h2>
          <ul className={LIST}>
            <li>
              <strong className="font-semibold text-brand-ink">Bare skin.</strong> Wash with your usual cleanser and wait
              about 15 minutes, so any redness from washing settles. No makeup, no tinted sunscreen.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">No fresh actives.</strong> Take the photographs before
              applying acids, retinoids, masks or anything that tingles.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">Hair back,</strong> glasses off, and nothing covering the
              area you are asking about.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">Clean the lens.</strong> A thumbprint on the camera blurs
              every photograph.
            </li>
          </ul>
        </section>

        <section>
          <h2 className={H2}>Lighting</h2>
          <ul className={LIST}>
            <li>
              <strong className="font-semibold text-brand-ink">Face a window in daytime.</strong> Daylight from the front,
              falling evenly on your face, is the single biggest difference between a readable photograph and an
              unreadable one.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">Not in direct sun.</strong> Bright sun bleaches detail and
              makes you squint. Indirect daylight is better.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">Overhead lights off.</strong> Yellow bulbs and ceiling lights
              cast shadows under the eyes and shift the colour of marks.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">Flash off,</strong> unless there is no daylight at all. Flash
              flattens texture and hides pigmentation.
            </li>
          </ul>
        </section>

        <section>
          <h2 className={H2}>Distance and focus</h2>
          <ul className={LIST}>
            <li>
              <strong className="font-semibold text-brand-ink">Full-face photos:</strong> about an arm&apos;s length, with
              your whole face from hairline to chin in frame and a little space around it.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">Close-ups:</strong> about a hand&apos;s length from the area.
              Closer than that and most phones cannot focus.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">Use the rear camera if someone can help.</strong> It is
              sharper than the selfie camera on almost every phone. On your own, the front camera is fine.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">Tap your face on the screen</strong> before you take the
              photograph, so the camera focuses on your skin rather than the background. Hold still, or rest your elbows
              on something.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">No zoom.</strong> Move the phone closer instead; digital
              zoom loses detail.
            </li>
          </ul>
        </section>

        <section>
          <h2 className={H2}>Angles</h2>
          <p className={`mt-3 ${P}`}>The upload step asks for these, depending on your plan:</p>
          <ul className={LIST}>
            {ANGLES.map(([name, how]) => (
              <li key={name}>
                <strong className="font-semibold text-brand-ink">{name}.</strong> {how}
              </li>
            ))}
          </ul>
          {plans.length > 0 ? (
            <>
              <p className={`mt-4 ${P}`}>How many photographs each plan takes:</p>
              <ul className={LIST}>
                {plans.map((p) => {
                  const s = settings[p.planKey as keyof typeof settings];
                  return (
                    <li key={p.planKey}>
                      {p.label}: {s ? describePhotoCount(s).toLowerCase() : "see the plan"}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </section>

        <section>
          <h2 className={H2}>Camera settings</h2>
          <ul className={LIST}>
            <li>
              <strong className="font-semibold text-brand-ink">Turn off beauty mode, smoothing and portrait blur.</strong>{" "}
              Many phones, especially in their selfie camera, smooth skin by default. Check the camera settings or the
              face icon on the camera screen before you start.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">No filters and no editing.</strong> Not even brightness.
              Upload the photograph exactly as the camera took it.
            </li>
            <li>
              <strong className="font-semibold text-brand-ink">Upload from your camera roll,</strong> not from a chat app.
              Sending a photo to yourself on a messaging app compresses it.
            </li>
          </ul>
        </section>

        <section>
          <h2 className={H2}>What makes a photo unusable</h2>
          <ul className={LIST}>
            {UNUSABLE.map(([what, why]) => (
              <li key={what}>
                <strong className="font-semibold text-brand-ink">{what}.</strong> {why}
              </li>
            ))}
          </ul>
          <p className={`mt-4 ${P}`}>
            The upload step checks each photograph as you add it and tells you if one looks dark, out of focus, compressed
            or like a screenshot, so you can retake it there and then. If a practitioner still cannot read one, we ask you for a new
            photograph rather than guess, and the 24-hour delivery window starts again once we have it. That is set out in
            our{" "}
            <Link href="/terms" className="underline underline-offset-2">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/refunds" className="underline underline-offset-2">
              refund policy
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className={H2}>Who sees them</h2>
          <p className={`mt-3 ${P}`}>
            Your photographs are private. They are used for one purpose, your assessment, are reviewed only by certified
            practitioners, and are never published. Our{" "}
            <Link href="/privacy" className="underline underline-offset-2">
              privacy policy
            </Link>{" "}
            explains how long they are kept.
          </p>
        </section>
      </div>

      <div className="mt-12 rounded-2xl bg-brand-cream-card px-6 py-5">
        <p className={P}>
          Ready? Photographs are taken near the end of the{" "}
          <Link href="/online-skin-consultation-pakistan" className="font-medium text-brand-primary underline underline-offset-2">
            online skin assessment
          </Link>
          , after the questionnaire. You can{" "}
          <Link href="/sample-assessment" className="font-medium text-brand-primary underline underline-offset-2">
            read a full sample assessment
          </Link>{" "}
          first, or see{" "}
          <Link href="/how-assessments-work" className="font-medium text-brand-primary underline underline-offset-2">
            how an assessment works
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
