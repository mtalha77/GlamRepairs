import Glass from "@/components/design/Glass";
import Link from "next/link";

import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";
import { youChoose } from "@/components/about/aboutContent";

/** "Pakistan and Nigeria", "Pakistan, Nigeria and Kenya". */
function joinCountries(countries: string[]): string {
  if (countries.length <= 1) return countries[0] ?? "";
  return `${countries.slice(0, -1).join(", ")} and ${countries[countries.length - 1]}`;
}

/**
 * "You choose who reads your skin" (About page, 10 November 2026). The
 * countries line is generated from practitioner_public, so it changes with
 * the roster and cannot go stale. The directory link shows only while the
 * directory is open.
 */
export default function YouChooseSection({ countries, directoryOpen }: { countries: string[]; directoryOpen: boolean }) {
  return (
    <section className="section-y">
      <div className="content-wrap max-w-4xl">
        <Glass level={1} className="p-6 sm:p-12">
        <AnimatedSlideIn direction="up">
          <h2 className="type-heading text-brand-ink">
            <span>{youChoose.headingLead} </span>
            <span className="font-serif italic text-brand-primary">{youChoose.headingEmphasis}</span>
          </h2>
        </AnimatedSlideIn>

        <AnimatedSlideIn direction="up" delay={120}>
          <div className="mt-6 space-y-4">
            {youChoose.paragraphs.map((p) => (
              <p key={p} className="type-body text-brand-ink">
                {p}
              </p>
            ))}
            {countries.length ? (
              <p className="type-body text-brand-ink">
                Our practitioners work from {joinCountries(countries)}. {youChoose.countriesNote}
              </p>
            ) : null}
          </div>
          {directoryOpen ? (
            <Link
              href={youChoose.cta.href}
              className="btn-primary mt-8"
            >
              {youChoose.cta.label}
              <span aria-hidden>→</span>
            </Link>
          ) : null}
        </AnimatedSlideIn>
        </Glass>
      </div>
    </section>
  );
}
