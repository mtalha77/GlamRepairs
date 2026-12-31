import type { Metadata } from "next";
import Link from "next/link";

import { onboardingHref } from "@/components/home/Navbar";
import SampleAssessmentDocument from "@/components/sample/SampleAssessmentDocument";
import SampleIcon from "@/components/sample/SampleIcons";
import JsonLd from "@/components/seo/JsonLd";
import { getPlanSettings } from "@/lib/plans/planSettings";
import { getServerPricingRegion } from "@/lib/pricing/geo";
import { formatPlanPrice, getPaidPlan } from "@/lib/plans/plansPublic";
import {
  SAMPLE_ANNOTATIONS,
  sampleValueCards,
} from "@/lib/sample/sampleAssessment";
import { AUTHORS, DEFAULT_AUTHOR_SLUG } from "@/lib/seo/authors";
import { personFactsFor } from "@/lib/seo/personFacts";
import {
  breadcrumbSchema,
  graph,
  medicalArticleSchema,
  personSchema,
} from "@/lib/seo/schema";
import { pageH1, pageMetadata } from "@/lib/seo/pageSeo";
import { splitAccent } from "@/lib/seo/headingAccent";

/**
 * /sample-assessment — HANDOVER-22 §3, rebuilt to HANDOVER-23's design.
 *
 * ── The objection this page answers ──────────────────────────────────────
 * "What do I actually get for the money?" is the question that stops the
 * sale, and no amount of feature copy answers it. The document itself does.
 * So the report is the page: it opens with the assessment, and the selling
 * comes after, once the reader already knows what is being sold.
 *
 * ── Why there are two columns ────────────────────────────────────────────
 * The report alone demonstrates quality to a reader who already knows what
 * to look for. The annotation column tells everyone else where to look —
 * that the practitioner named what she saw rather than applying a skin-type
 * label, that the reader's own answers come back to them, that the timeline
 * includes the weeks where nothing has happened yet. The report sticks
 * while that column scrolls, so each note is read against the section it
 * describes.
 *
 * ── The one number that is read, not typed ───────────────────────────────
 * The follow-up window comes from `plan_settings` and the price from
 * `country_pricing` (through plans_public), for the same reason /compare reads them: a marketing
 * card that outlives the decision to change "30 days" is exactly how these
 * numbers go stale and start contradicting the pricing page.
 *
 * ── Why the schema is MedicalWebPage and not Product or Review ───────────
 * The temptation is `Product` with an `offers` block, or worse a `Review`.
 * Both would be false: this page is not a purchasable item and nothing on
 * it is a customer's testimonial. `medicalArticleSchema` emits
 * MedicalWebPage with `audience: Patient` — accurate, and the node the site
 * already uses for health-information pages. The same restraint
 * lib/seo/schema.ts documents for Physician/MedicalClinic applies here.
 *
 * No `datePublished` fiction either: the sample is undated on purpose, but
 * schema requires a date, so the date used is the date the page shipped —
 * when this document was published, not when a client was assessed.
 */

export const dynamic = "force-dynamic";

const PUBLISHED = "2026-09-14";

const TITLE = "See a real assessment";
const DESCRIPTION =
  "Read a full sample skin assessment before you pay: the same structure, " +
  "length and wording a certified practitioner writes for every client. " +
  "Ingredients and percentages, never product brands.";

/*
 * HANDOVER-45 — title, description, H1 and social image from `page_seo`
 * ('/sample-assessment'), edited in Studio → SEO. `pageMetadata` always sets
 * `openGraph.images` and an explicit `twitter` block, which is the defect
 * HOTFIX-25 §2.4 fixed on this page by hand. TITLE and DESCRIPTION remain
 * as the fallback, the eyebrow, and the page's own JSON-LD.
 */
export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata(
    "/sample-assessment",
    { title: "See a Real Skin Assessment Before You Pay", description: DESCRIPTION },
    { type: "article" },
  );
}

export default async function SampleAssessmentPage() {
  const sampleH1 = splitAccent(
    await pageH1("/sample-assessment", "This is exactly what you receive"),
    2,
  );
  const author = AUTHORS[DEFAULT_AUTHOR_SLUG];
  const [plans, region] = await Promise.all([
    getPlanSettings(),
    getServerPricingRegion(),
  ]);
  /*
   * HANDOVER-27 §1.4 — the single plan, read from `plans_public`.
   *
   * Both of these used to name Clarity: the value cards took its support
   * window and the closing CTA quoted its price. Clarity is retired, so
   * that CTA was advertising a plan nobody can buy, at a price that is not
   * for sale.
   */
  const paidPlan = await getPaidPlan(region.code);
  const cards = sampleValueCards({
    supportDays: paidPlan?.supportDays ?? plans.transform.supportDays,
  });
  const paidPrice = paidPlan ? formatPlanPrice(paidPlan) : "";
  const videoMinutes = paidPlan?.videoMinutes ?? 15;

  return (
    <>
      <JsonLd
        data={graph(
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "See a real assessment", path: "/sample-assessment" },
          ]),
          medicalArticleSchema({
            title: "Sample skin assessment",
            description: DESCRIPTION,
            path: "/sample-assessment",
            author,
            datePublished: PUBLISHED,
          }),
          // The author node the article references has to exist in the graph,
          // or `author: {"@id": ...}` points at nothing.
          personSchema(author, await personFactsFor(author.slug)),
        )}
      />

      <main>
        {/*
          HOTFIX-25 §1.1 — a <section>, not a <header>.

          This is the page's hero, not site navigation. As a <header> it was
          the only <header> on the page, contained zero links and zero
          images, and an SEO crawl read that as "the site header is empty"
          rather than "this page has no site header". The real site header
          now comes from app/(site)/layout.tsx and sits above this.
        */}
        <section className="pt-16 text-center md:pt-20">
          <div className="content-wrap">
            <p className="type-eyebrow text-brand-accent">{TITLE}</p>
            <h1 className="type-display mx-auto mt-2 max-w-4xl text-brand-ink">
              {sampleH1.lead ? <>{sampleH1.lead}{" "}</> : null}
              <em className="italic text-brand-primary">{sampleH1.accent}</em>
            </h1>
            <p className="type-lead mx-auto mt-4 max-w-xl text-brand-gray">
              A complete assessment, written by hand for one person. Read it in
              full before you pay anything.
            </p>
            {/*
              ⚠️ The supplied design read "shared with permission, identifying
              details removed". That is not used and must not be reintroduced:
              it asserts a real client's real report is on this page and that
              they agreed to it, and neither is true. A composite makes the
              same argument without making a false claim about a real person's
              medical information. See lib/sample/sampleAssessment.ts.
            */}
            <p className="mt-4 inline-block rounded-full border border-brand-gold-edge bg-brand-cream px-4 py-2 text-xs font-medium text-brand-gold-ink">
              A demonstration. The client is a composite; no real
              client&apos;s report is published.
            </p>
          </div>
        </section>

        <div className="content-wrap">
          <div className="grid items-start gap-10 pb-16 pt-12 lg:grid-cols-[1.15fr_0.85fr]">
            <SampleAssessmentDocument />

            <div className="flex flex-col gap-4">
              {SAMPLE_ANNOTATIONS.map((note) => (
                <div
                  key={note.title}
                  className="glass-flat rounded-3xl p-6"
                >
                  <span className="type-eyebrow mb-2 inline-flex items-center rounded-full bg-brand-purple-soft px-2 text-brand-primary">
                    {note.section}
                  </span>
                  <h3 className="type-card-title mb-2">
                    {note.title}
                  </h3>
                  <p className="type-small text-brand-gray">
                    {note.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <section className="section-y">
          <div className="content-wrap max-w-5xl">
            <p className="type-eyebrow text-center text-brand-accent">
              What you are paying for
            </p>
            <h2 className="type-heading mt-2 text-center text-brand-ink">
              Six things a free quiz{" "}
              <em className="italic text-brand-primary">cannot give you</em>
            </h2>
            <p className="type-lead mx-auto mb-12 mt-4 max-w-xl text-center text-brand-gray">
              The report above is the deliverable. These are the reasons it is
              worth more than the page it sits on.
            </p>

            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map((card) => (
                <li
                  key={card.title}
                  /* Alternating grounds rather than one flat fill, so a
                     three-column grid reads as a set instead of a table. */
                  className="glass-flat rounded-3xl p-6 transition-transform duration-300 hover:-translate-y-1 motion-reduce:transition-none"
                >
                  <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white text-brand-primary shadow-sm">
                    <SampleIcon name={card.icon} />
                  </span>
                  <h3 className="type-card-title mb-2">
                    {card.title}
                  </h3>
                  <p className="type-body text-brand-gray">
                    {card.body}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mt-12 text-center">
              <Link
                href={onboardingHref}
                className="btn-primary"
              >
                Get my assessment &rarr;
              </Link>
              <span className="type-small mt-4 block text-brand-gray">
                {paidPrice}. One payment, including a {videoMinutes} minute
                video consultation. Delivered within 24 hours.
              </span>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
