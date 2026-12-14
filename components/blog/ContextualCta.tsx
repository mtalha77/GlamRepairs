import Link from "next/link";

/**
 * Handover 79 Priority 3: one line tied to the post's subject, straight
 * after the article, linking to a service page (never the homepage).
 *
 * The Korean skincare and ingredient posts rank for product searches
 * ("best cream for pigmentation"). The reader came for a product; the
 * honest bridge is that a practitioner can say which product suits THEIR
 * skin and in what order. Copy stays inside the cosmetic scope: no
 * diagnose, prescribe or treat.
 */
type Cta = { line: string; href: string; label: string };

const ASSESSMENT = "/online-skin-consultation-pakistan";
const HOW = "/how-assessments-work";

const PIGMENTATION: Cta = {
  line:
    "Dark spots, melasma and acne marks look alike and need different creams. A practitioner can tell which one you have from your photographs, and which of these suits your skin.",
  href: ASSESSMENT,
  label: "How an online skin assessment works",
};

const BY_SLUG: Record<string, Cta> = {
  "korean-skincare-pigmentation-dark-spots": PIGMENTATION,
  "cream-for-dark-spots-pakistan": PIGMENTATION,
  "melasma-acne-marks-sun-spots-difference": PIGMENTATION,
};

const BY_CLUSTER: Record<string, Cta> = {
  "korean-skincare": {
    line: "Every product here suits someone. A practitioner can tell you which of them suit your skin, and in what order to use them.",
    href: ASSESSMENT,
    label: "Get a routine written for your skin",
  },
  ingredients: {
    line: "Whether this suits your skin, at what strength, and where it sits in your routine is what a practitioner works out from your photographs.",
    href: ASSESSMENT,
    label: "Get a routine written for your skin",
  },
  diagnostic: {
    line: "Reading these signs on your own face is harder than reading about them. A practitioner reads them from your photographs and writes the routine that follows.",
    href: HOW,
    label: "See what an assessment includes",
  },
  "air-quality": {
    line: "Smog does different things to different skin. A practitioner can tell what it is doing to yours, and what to change in your routine for the season.",
    href: ASSESSMENT,
    label: "How an online skin assessment works",
  },
  pakistan: {
    line: "Heat, humidity and hard water show up differently on every face. A practitioner can tell which of them is behind what you see on yours.",
    href: ASSESSMENT,
    label: "How an online skin assessment works",
  },
};

export function contextualCtaFor(slug: string, cluster: string | null | undefined): Cta | null {
  return BY_SLUG[slug] ?? (cluster ? BY_CLUSTER[cluster] : undefined) ?? null;
}

export default function ContextualCta({ slug, cluster }: { slug: string; cluster: string | null | undefined }) {
  const cta = contextualCtaFor(slug, cluster);
  if (!cta) return null;
  return (
    <aside className="mt-10 rounded-2xl border-l-4 border-brand-primary bg-brand-purple-soft px-5 py-4" aria-label="Get this read for your skin">
      <p className="leading-relaxed text-brand-ink">{cta.line}</p>
      <Link href={cta.href} className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand-primary underline underline-offset-2">
        {cta.label}
      </Link>
    </aside>
  );
}
