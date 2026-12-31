/**
 * MERGED FILE — replaces app/layout.tsx.
 *
 * Everything the dev already had is preserved verbatim: the four font
 * definitions, the `h-full antialiased` html classes, the body classes and
 * `suppressHydrationWarning`, and the Google Analytics gtag block.
 *
 * ⚠️ Do NOT add a second analytics tag anywhere. GA (G-5B70X63TRH) is wired
 * here through <GoogleTag />, on every page except the internal /studio.
 * A duplicate would double-count every session and quietly corrupt the
 * funnel data the ad spend depends on.
 *
 * What is new:
 *   • metadataBase + canonical  → fixes "Duplicate pages without canonical" (4 errors)
 *   • real title / description  → fixes "Title too short", "Meta description too short"
 *   • openGraph + twitter       → fixes "Open Graph tags missing" (23), "X card missing" (23)
 *   • site-wide JSON-LD graph   → E-E-A-T entities, invisible to Ahrefs but the
 *                                 single biggest lever for a YMYL site
 */
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Playfair_Display } from "next/font/google";
import EnquiryClickTracker from "@/components/analytics/EnquiryClickTracker";
import VercelAnalytics from "@/components/analytics/VercelAnalytics";
import GoogleTag from "@/components/analytics/GoogleTag";
import MetaPixel from "@/components/analytics/MetaPixel";
import StickyGetStartedTab from "@/components/cta/StickyGetStartedTab";
import AmbientLight from "@/components/design/AmbientLight";
import JsonLd from "@/components/seo/JsonLd";
import { AUTHORS, DEFAULT_AUTHOR_SLUG } from "@/lib/seo/authors";
import { graph, organizationSchema, personSchema, websiteSchema } from "@/lib/seo/schema";
import { getSeoSettings } from "@/lib/seo/pageSeo";
import { personFactsFor } from "@/lib/seo/personFacts";
import { listServedCountries } from "@/lib/seo/areaServed";
import { SITE } from "@/lib/seo/site";
import "./globals.css";

const GA_MEASUREMENT_ID = "G-5B70X63TRH";

/**
 * Fonts — HANDOVER-23 §0, measured rather than assumed.
 *
 * ── What the 152 KB actually is ──────────────────────────────────────────
 * §0 reports 152 KB of fonts across four families. Confirmed exactly, by
 * reading the built @font-face rules and the file sizes they point at. The
 * figure is the four PRELOADED latin subsets:
 *
 *   Inter latin              47.3 KB
 *   Playfair Display italic  38.0 KB
 *   Playfair Display normal  37.6 KB
 *   Geist latin              28.6 KB
 *                           ────────
 *                           151.5 KB
 *
 * ── What was done, and what §0 asked for that would not have worked ──────
 *
 * ✅ Inter is gone, and it was the largest single face — 47.3 KB, 31% of the
 *    preloaded payload. But it could not simply be deleted: `font-inter` was
 *    on 19 elements across Hero, Navbar, SkinAssessment and WhatYouGetSection
 *    — the entire above-the-fold homepage. Deleting the family alone would
 *    have dropped all of it to a system fallback. The 19 usages were migrated
 *    to `font-sans` (Geist) first, which is why this is a real 47.3 KB saving
 *    rather than a visible regression. Inter and Geist are both neutral
 *    grotesques, so the substitution is close — but it IS a substitution, and
 *    the hero now sets in Geist.
 *
 * ⚠️ Geist Mono was NOT moved into the studio layout. Two reasons, both
 *    checked:
 *      1. It already carries `preload: false`, so it is not in the 152 KB at
 *         all. Moving it frees zero bytes on any page.
 *      2. It is used on four PUBLIC surfaces — /credentials (the HEC
 *         reference), /gift/[code], components/about/CredentialsCard and the
 *         funnel's PaymentDetails, where account number and IBAN are set in
 *         monospace because a monospace face is doing real work there.
 *         Scoping it to the studio would break all four.
 *    The instruction would have cost four broken surfaces to save nothing.
 *
 * ℹ️ `display: "swap"` was already on all four families, added in HANDOVER-15.
 *    Nothing to do.
 *
 * Playfair keeps both styles: the italic is load-bearing on ProblemCard,
 * TrustPrivacyCard, WhatYouGetSection and TestimonialDeck, where serif italic
 * in brand-primary is the site's house emphasis.
 */
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

/*
 * HANDOVER-45 — the title template's suffix and the site name come from
 * `seo_settings`, so every page (including the ones not in `page_seo`)
 * carries the same brand, and Studio → SEO can change it without a deploy.
 */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSeoSettings();
  return {
  // Makes every relative canonical/OG URL resolve against the www host.
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name}: ${SITE.tagline}`,
    // Page-level titles render as "Pricing | GlamRepairs".
    template: `%s${settings.titleSuffix}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  publisher: SITE.legalName,
  category: "Health & Beauty",
  // Root canonical. Every other route should export its own
  // `alternates: { canonical: "/its-path" }` — see README.
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: settings.brandName,
    locale: SITE.locale,
    url: SITE.url,
    title: `${SITE.name}: ${SITE.tagline}`,
    description: SITE.description,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE.name}: ${SITE.tagline}`,
    description: SITE.description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  /*
   * HOTFIX-26 Part 2 — `icons` is deliberately ABSENT now.
   *
   * That is the fix, not an omission. Declaring `icons` here OVERRIDES
   * Next's file conventions, which is exactly why /favicon.ico returned 404
   * even once a favicon existed: this block named only /icon.svg and
   * /apple-icon.svg, so app/favicon.ico was never emitted as a tag. With it
   * gone, app/favicon.ico, app/icon.svg and app/apple-icon.png are picked up
   * automatically and all three get correct tags.
   *
   * /favicon.ico matters beyond tidiness: Google's crawler looks for one at
   * the site root and uses it beside the search result. A 404 there means no
   * icon on the one surface this site is trying to win.
   *
   * The old declaration also pointed `apple` at an SVG. iOS does not
   * reliably accept SVG for a home-screen icon, so that is a PNG now.
   */
  manifest: "/site.webmanifest",
};
}

/**
 * HOTFIX-26 Part 2 — the brand colours the browser chrome uses.
 *
 * `themeColor` belongs on the viewport export, not on `metadata`; putting it
 * in metadata is silently ignored in this version of Next. It pairs with
 * `background_color` in site.webmanifest so an installed PWA's splash screen
 * is brand cream rather than defaulting to white.
 */
export const viewport: Viewport = {
  themeColor: "#662d91",
  // The site is designed light-only; tells the browser not to render it in
  // dark. Pairs with `color-scheme: light` in globals.css.
  colorScheme: "light",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const practitioner = AUTHORS[DEFAULT_AUTHOR_SLUG];
  const [seoSettings, practitionerFacts, served] = await Promise.all([
    getSeoSettings(),
    personFactsFor(DEFAULT_AUTHOR_SLUG),
    listServedCountries(),
  ]);

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${playfair.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full bg-background text-foreground"
      >
        {/* Site-wide entity graph. The Person node carries the credential that
            earns E-E-A-T credit on every YMYL page that references it. */}
        <JsonLd
          data={graph(
            organizationSchema(seoSettings, served),
            websiteSchema(seoSettings.brandName),
            personSchema(practitioner, practitionerFacts),
          )}
        />

        {/* Google tag (gtag.js) — every public page; skipped on /studio,
            which is internal. See components/analytics/GoogleTag.tsx. */}
        <GoogleTag id={GA_MEASUREMENT_ID} />
        {/* Handover 64: off until NEXT_PUBLIC_META_PIXEL_ID is set. */}
        <MetaPixel id={process.env.NEXT_PUBLIC_META_PIXEL_ID} />
        {/* HANDOVER-89 §4 — fixed, static, behind everything. */}
        <AmbientLight />
        {children}
        {/* HANDOVER-22 §2 — mounted site-wide; it suppresses itself across
            /onboarding/* and while the plans are on screen. */}
        <StickyGetStartedTab />
        <VercelAnalytics />
        <EnquiryClickTracker />
      </body>
    </html>
  );
}
