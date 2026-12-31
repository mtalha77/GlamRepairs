import SectionHeading, { Em } from "@/components/design/SectionHeading";
import ReviewsDrum from "@/components/reviews/ReviewsDrum";
import { REVIEWS } from "@/lib/reviews";

/** Country names for the filter chips, from the codes the reviews carry. */
function countryNames(): Record<string, string> {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  return Object.fromEntries([...new Set(REVIEWS.map((r) => r.country))].map((c) => [c, names.of(c) ?? c]));
}

/**
 * HANDOVER-12 §5 — the section wrapper.
 *
 * A server component around a client deck, so the heading and the section
 * chrome cost no JavaScript; only the deck itself hydrates.
 *
 * Compact on purpose: ~56px of top padding. This is a trust beat sitting
 * between two larger sections, not a feature block, and giving it the
 * padding of a feature block is what would make it read as filler.
 *
 * Renders nothing at all when there are no reviews — better an absent
 * section than an empty frame promising social proof that isn't there.
 */
export default function TestimonialsSection() {
  if (REVIEWS.length === 0) return null;

  return (
    <section
      aria-labelledby="testimonials-heading"
      /* HANDOVER-23 §1.4 — one of the three sections that get the radial.
         This is where a reader decides whether to believe the claims above
         it, so lifting it off the flat run of sections is the point. */
      className="section-y"
    >
      <div className="content-wrap">
        <SectionHeading
          id="testimonials-heading"
          align="center"
          eyebrow="In their words"
          title={
            <>
              What our clients <Em>are saying</Em>
            </>
          }
          lead="Every assessment is written by hand, for one person."
          className="mb-12"
        />

        <ReviewsDrum reviews={REVIEWS} countryNames={countryNames()} />
      </div>
    </section>
  );
}
