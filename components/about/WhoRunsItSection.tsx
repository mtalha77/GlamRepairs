import Glass from "@/components/design/Glass";
import Image from "next/image";

import AnimatedSlideIn from "@/components/home/AnimatedSlideIn";
import { MANAGING_DIRECTOR, PAYMENT } from "@/lib/seo/site";

/**
 * "Who runs Glam Repairs". Talha, 29 October 2026, with his own photograph.
 *
 * The bank account clients pay into is in his name (PAYMENT.ownerDisclosure),
 * so putting a face and a role to that name on the About page answers the
 * question before it is asked at the payment step. The wording keeps the
 * division of work exact: he runs the business; he does not read
 * photographs or write assessments, which is the practitioner's work.
 */
export default function WhoRunsItSection() {
  return (
    <section className="section-y">
      <div className="content-wrap max-w-4xl">
        <Glass level={2} className="p-6 sm:p-12 grid items-center gap-8 sm:grid-cols-[220px_1fr] sm:gap-12">
        <AnimatedSlideIn direction="up">
          <Image
            src={MANAGING_DIRECTOR.photo}
            alt={MANAGING_DIRECTOR.name}
            // Fixed size, no `sizes`: it never renders wider than 220px, so
            // 1x and 2x candidates are all it needs. With `sizes` set,
            // next/image listed every width up to 2048 and used the 2048
            // variant as the fallback src.
            width={220}
            height={220}
            className="mx-auto aspect-square w-[60vw] max-w-[220px] rounded-4xl object-cover sm:w-full"
          />
        </AnimatedSlideIn>
        <AnimatedSlideIn direction="up" delay={120}>
          <div className="text-center sm:text-left">
            <h2 className="type-heading text-brand-ink">
              <span>Who runs</span>{" "}
              <span className="font-serif italic text-brand-primary">Glam Repairs</span>
            </h2>
            <p className="type-body mt-4 text-brand-ink">
              <span className="font-serif italic">{PAYMENT.accountTitle}</span>, {MANAGING_DIRECTOR.title}, runs Glam Repairs alongside Ayma Arif. He looks
              after the business: payments, the platform, and the practitioners who join it.
            </p>
            <p className="type-body mt-4 text-brand-gray">
              He does not read photographs or write assessments. That is the practitioner&apos;s work, and it stays with them.
              If you pay by bank transfer, his is the name you will see on the account.
            </p>
          </div>
        </AnimatedSlideIn>
        </Glass>
      </div>
    </section>
  );
}
