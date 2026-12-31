import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";
import { whereYouLive } from "@/components/about/aboutContent";

/**
 * "Why a routine has to know where you live". Keeps every Pakistani example
 * (hard water, humidity, air quality, sun) and carries the reasoning to the
 * other places clients write from, so the service reads as one that takes
 * climate seriously rather than one that only serves Pakistan.
 */
export default function WhereYouLiveSection() {
  return (
    <section className="section-y">
      <div className="content-wrap max-w-3xl">
        <AnimatedSlideIn direction="up">
          <h2 className="type-heading text-brand-ink">
            <span>
              {whereYouLive.headingLead}{" "}
            </span>
            <span className="font-serif italic text-brand-primary">
              {whereYouLive.headingEmphasis}
            </span>
          </h2>
        </AnimatedSlideIn>

        <AnimatedSlideIn direction="up" delay={120}>
          <div className="mt-6 space-y-4">
            {whereYouLive.paragraphs.map((p) => (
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
