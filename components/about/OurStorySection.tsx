import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";
import { whoReviews } from "@/components/about/aboutContent";
import CredentialsCard from "@/components/about/CredentialsCard";
import { PRACTITIONER } from "@/lib/seo/authors";

/**
 * "Who reviews your skin". The client chooses the practitioner (10 November
 * 2026), so this no longer says one named person reads every assessment.
 * Ayma's paragraph and card stay as the page's E-E-A-T anchor; the
 * credential wording must match lib/seo/authors.ts exactly: BS Cosmetology &
 * Dermatology Science, never a medical title.
 */
export default function OurStorySection({ degreeVerified = false }: { degreeVerified?: boolean }) {
  return (
    <section className="section-y">
      <div className="content-wrap max-w-4xl text-center">
        <AnimatedSlideIn direction="up">
          <h2 className="type-heading text-brand-ink">
            <span>
              {whoReviews.headingLead}
            </span>{" "}
            <span className="font-serif italic text-brand-primary">
              {whoReviews.headingEmphasis}
            </span>
          </h2>
        </AnimatedSlideIn>

        <AnimatedSlideIn direction="up" delay={120}>
          <p className="type-lead mx-auto mt-4 max-w-2xl">
            <span className="text-brand-ink">
              {whoReviews.subheadingLead}{" "}
            </span>
            <span className="font-serif italic text-brand-gray">
              {whoReviews.subheadingEmphasis}
            </span>
          </p>
        </AnimatedSlideIn>

        <AnimatedSlideIn direction="up" delay={240}>
          <div className="mx-auto mt-8 max-w-3xl space-y-4">
            {whoReviews.paragraphs.map((p) => (
              <p key={p} className="type-body text-brand-ink">
                {p}
              </p>
            ))}
            {/*
              Ayma's own paragraph, above her card. It connects her clinic
              years to what a client is buying: whether a photograph can be
              read at all.
            */}
            {PRACTITIONER.experienceLong ? (
              <p className="type-body text-brand-ink">
                {PRACTITIONER.experienceLong}
              </p>
            ) : null}
          </div>
        </AnimatedSlideIn>

        <AnimatedSlideIn direction="up" delay={320}>
          {/* HOTFIX-6 §1 / HANDOVER-11 §2 — the page's E-E-A-T anchor.
              Keep it here, not folded into the prose above. Was a flat
              CredentialsBlock; now a three-band card, because four
              credentials of equal visual weight meant the HEC attestation
              read as quietly as the rest. Wider max-width than the old
              block: the two-column credential grid needs the room. */}
          <div className="mx-auto mt-8 max-w-3xl">
            <CredentialsCard degreeVerified={degreeVerified} />
          </div>
        </AnimatedSlideIn>
      </div>
    </section>
  );
}
