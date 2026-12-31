import Glass from "@/components/design/Glass";
import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";
import { whatWeWontDo } from "@/components/about/aboutContent";

/**
 * "What we will not do" — the boundary statements. These are the trust
 * signals that make the disclaimers elsewhere on the site credible: a page
 * that states its own limits plainly is harder to accuse of overreach.
 */
export default function WhatWeWontDoSection() {
  return (
    <section className="section-y">
      <div className="content-wrap max-w-4xl">
        <Glass level={1} className="p-6 sm:p-12">
        <AnimatedSlideIn direction="up">
          <h2 className="type-heading text-brand-ink">
            What we will not do
          </h2>
        </AnimatedSlideIn>

        <ul className="mt-8 space-y-6">
          {whatWeWontDo.map((item, i) => (
            <li key={item.lead}>
              <AnimatedSlideIn direction="up" delay={i * 70}>
                <p className="type-body text-brand-ink">
                  <span className="font-semibold text-brand-primary">
                    {item.lead}
                  </span>{" "}
                  {item.body}
                </p>
              </AnimatedSlideIn>
            </li>
          ))}
        </ul>
        </Glass>
      </div>
    </section>
  );
}
