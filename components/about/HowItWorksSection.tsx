import Glass from "@/components/design/Glass";
import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";
import { howItWorks } from "@/components/about/aboutContent";

/** "How a consultation works" — the four-step process, in order. */
export default function HowItWorksSection() {
  return (
    <section className="section-y">
      <div className="content-wrap max-w-4xl">
        <Glass level={1} className="p-6 sm:p-12">
        <AnimatedSlideIn direction="up">
          <h2 className="type-heading text-brand-ink">
            How a consultation works
          </h2>
        </AnimatedSlideIn>

        <ol className="mt-8 space-y-6">
          {howItWorks.map((step, i) => (
            <li key={step.title}>
              <AnimatedSlideIn direction="up" delay={i * 70}>
                <div className="flex gap-4">
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-primary font-sans text-sm font-bold text-white"
                  >
                    {i + 1}
                  </span>
                  <p className="type-body text-brand-ink">
                    <span className="font-semibold text-brand-primary">
                      {step.title}
                    </span>{" "}
                    {step.body}
                  </p>
                </div>
              </AnimatedSlideIn>
            </li>
          ))}
        </ol>
        </Glass>
      </div>
    </section>
  );
}
