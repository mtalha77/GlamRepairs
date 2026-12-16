import type { Metadata } from "next";
import Link from "next/link";

import CredentialsBlock from "@/components/seo/CredentialsBlock";
import Breadcrumbs, { type Crumb } from "@/components/seo/Breadcrumbs";
import JsonLd from "@/components/seo/JsonLd";
import { getPublicPractitioner } from "@/lib/practitioners/directory";
import { getAuthor } from "@/lib/seo/authors";
import { breadcrumbSchema, graph } from "@/lib/seo/schema";
import { BUSINESS, canonicalOg, SITE } from "@/lib/seo/site";

/**
 * Handover 81 Part 7. A press page for journalists and editors.
 *
 * Every fact is read from the same sources the rest of the site renders:
 * credentials and reference numbers from CredentialsBlock (lib/seo/site.ts
 * CREDENTIALS via lib/seo/authors.ts), focus areas and photo from the
 * practitioner's public row, the contact from BUSINESS.email. No
 * practitioner registration number is printed: Ayma has none, and the
 * site never prints one. One contact route, on purpose.
 */

const TITLE = "Press and media";
const DESCRIPTION =
  "Press information for Glam Repairs: a short and a long bio of Ayma Arif, Certified Aesthetics Practitioner, her credentials with reference numbers, a photo, topics and one contact.";
const SLUG = "ayma-arif";
const FALLBACK_PHOTO = "/images/ayma-480.webp";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...canonicalOg("/press", { title: `${TITLE} | ${SITE.name}`, description: DESCRIPTION }),
};

export const revalidate = 3600;

/**
 * Subjects she can speak to from practice and from what the site publishes.
 * Each one has published work behind it, linked, so an editor can check the
 * angle before asking.
 */
const TOPICS: { label: string; href: string }[] = [
  { label: "Smog season and skin in Lahore and Punjab", href: "/blog/smog-skin-problems-lahore" },
  { label: "Hard water and the skin barrier", href: "/blog/damaged-skin-barrier-signs-repair" },
  { label: "Unregulated whitening and dark spot creams", href: "/blog/cream-for-dark-spots-pakistan" },
  { label: "Melasma, acne marks and sun spots on brown skin", href: "/blog/melasma-acne-marks-sun-spots-difference" },
  { label: "Starting retinol and actives safely", href: "/blog/how-to-start-retinol-pakistan" },
  { label: "Korean skincare in Pakistan: what works and what is marketing", href: "/blog/korean-skincare-pakistan" },
  { label: "Remote skin assessment: what a photograph can and cannot show", href: "/how-assessments-work" },
];

const P = "leading-relaxed text-brand-gray";
const H2 = "font-[family-name:var(--font-playfair)] text-2xl text-brand-ink";

export default async function PressPage() {
  const author = getAuthor(SLUG);
  const profile = await getPublicPractitioner(SLUG, null);
  const photo = profile?.card.photo ?? FALLBACK_PHOTO;
  const focus = profile?.card.focus ?? [];
  const trail: Crumb[] = [
    { name: "Home", path: "/" },
    { name: TITLE, path: "/press" },
  ];

  const name = author?.name ?? "Ayma Arif";
  const title = author?.title ?? "Certified Aesthetics Practitioner";
  const degree = author?.credentials ?? "BS Cosmetology & Dermatology Science";

  const shortBio =
    `${name} is a ${title} at ${SITE.name}, where she reads online skin assessments by hand and reviews the ` +
    `site's skincare articles. She holds a ${degree} degree and spent five years in practice at aesthetic clinics in Lahore.`;

  const longBio = [
    `${name} is a ${title} at ${SITE.name}, an online skin assessment service based in Lahore, and reviews its ` +
      `skincare articles. Clients send a detailed questionnaire and photographs; she reads them by hand and writes a routine ` +
      `that names ingredients and strengths rather than brands.`,
    `She holds a ${degree} degree, attested by the Higher Education Commission of Pakistan, and is a member of ` +
      `the International Dermoscopy Society. Before ${SITE.name} she spent five years in practice at aesthetic ` +
      `clinics in Lahore, assessing skin face to face, several hundred faces a year in the same climate and the same ` +
      `hard water her clients live with.`,
    ...(focus.length > 0
      ? [`Her focus areas are ${joinList(focus.map((f) => f.toLowerCase()))}, with particular attention to how smog, ` +
          `hard water and unregulated skin-lightening creams affect skin in Pakistan.`]
      : []),
    `She is not a physician or dermatologist, and says so: ${SITE.name} provides cosmetic skincare guidance and ` +
      `refers anything that needs medical care to a doctor.`,
  ];

  const mail = `mailto:${BUSINESS.email}?subject=${encodeURIComponent("Press enquiry")}`;

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <JsonLd data={graph(breadcrumbSchema(trail))} />
      <Breadcrumbs trail={trail} className="mb-8" />
      <h1 className="font-[family-name:var(--font-playfair)] text-4xl leading-tight text-brand-ink">{TITLE}</h1>
      <p className="mt-4 text-lg leading-relaxed text-brand-gray">
        For journalists, editors and producers. Everything on this page may be quoted or reproduced with credit to{" "}
        {SITE.name}.
      </p>

      <div className="mt-12 space-y-12">
        <section className="flex flex-col gap-6 sm:flex-row sm:items-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt={`${name}, ${title}`}
            width={240}
            height={240}
            className="h-40 w-40 shrink-0 rounded-2xl object-cover sm:h-48 sm:w-48"
          />
          <div>
            <h2 className={H2}>{name}</h2>
            <p className={`mt-1 ${P}`}>{title}</p>
            <p className="mt-3 text-sm">
              <a href={photo} download className="font-medium text-brand-primary underline underline-offset-2">
                Download photo
              </a>
              <span className="text-brand-gray"> · </span>
              <Link href={`/authors/${SLUG}`} className="font-medium text-brand-primary underline underline-offset-2">
                Author profile
              </Link>
            </p>
          </div>
        </section>

        <section>
          <h2 className={H2}>Short bio</h2>
          <p className={`mt-3 ${P}`}>{shortBio}</p>
        </section>

        <section>
          <h2 className={H2}>Long bio</h2>
          <div className="mt-3 space-y-3">
            {longBio.map((para) => (
              <p key={para.slice(0, 32)} className={P}>
                {para}
              </p>
            ))}
          </div>
        </section>

        <section>
          <h2 className={H2}>Credentials</h2>
          <p className={`mt-3 ${P}`}>
            Each reference can be checked with the issuing body. How to verify each one is on{" "}
            <Link href="/credentials" className="underline underline-offset-2">
              our credentials page
            </Link>
            .
          </p>
          <div className="mt-4 rounded-2xl border border-brand-border-light/60 bg-white px-5 py-4">
            <CredentialsBlock slug={SLUG} />
          </div>
        </section>

        <section>
          <h2 className={H2}>Topics</h2>
          <ul className={`mt-3 list-disc space-y-1.5 pl-5 ${P}`}>
            {TOPICS.map((t) => (
              <li key={t.href}>
                <Link href={t.href} className="underline underline-offset-2">
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className={`mt-3 ${P}`}>
            Season-by-season air quality figures for Pakistani cities, from our own hourly record, are on the{" "}
            <Link href="/air-quality" className="underline underline-offset-2">
              air quality pages
            </Link>{" "}
            and may be cited with a link.
          </p>
        </section>

        <section>
          <h2 className={H2}>Contact</h2>
          <p className={`mt-3 ${P}`}>
            Email{" "}
            <a href={mail} className="font-medium text-brand-primary underline underline-offset-2">
              {BUSINESS.email}
            </a>{" "}
            with &ldquo;Press&rdquo; in the subject, your outlet and your deadline. She speaks English and Urdu.
          </p>
        </section>
      </div>
    </main>
  );
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
