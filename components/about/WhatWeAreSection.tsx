import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";
import { whatWeAre } from "@/components/about/aboutContent";

/** "What Glam Repairs is" — states the cosmetic-vs-medical boundary early. */
export default function WhatWeAreSection() {
  return (
    <section className="section-y">
      <div className="content-wrap max-w-3xl">
        <AnimatedSlideIn direction="up">
          <h2 className="type-heading text-brand-ink">
            <span>
              {whatWeAre.headingLead}{" "}
            </span>
            <span className="font-serif italic text-brand-primary">
              {whatWeAre.headingEmphasis}
            </span>
          </h2>
        </AnimatedSlideIn>

        <AnimatedSlideIn direction="up" delay={120}>
          <div className="mt-6 space-y-4">
            {whatWeAre.paragraphs.map((p) => (
              <p
                key={p}
                className="type-body text-brand-ink"
              >
                {p}
              </p>
            ))}
          </div>
        </AnimatedSlideIn>
      </div>
    </section>
  );
}
