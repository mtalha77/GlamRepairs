import type { ReactNode } from "react";
import Image from "next/image";
import { ChatIcon, PhoneIcon } from "@/components/ui/ContactIcons";
import LocalHoursNote from "@/components/home/LocalHoursNote";
import { LOGO_ASSET } from "@/components/home/Logo";
import Link from "next/link";

import { BOOKING_START_HREF } from "@/components/booking/bookingConfig";
import { BUSINESS, SITE } from "@/lib/seo/site";

const CTA_IMAGE = "/images,svgs/cta_ginger_woman.webp";
const FOOTER_LOGO = LOGO_ASSET.color;

const contactEmail = BUSINESS.email;

/*
 * Footer navigation, in two columns.
 *
 * ── Privacy and Terms are deliberately NOT here ──────────────────────────
 * They live in the bottom bar, and they used to live in both. Two links to
 * the same page from one footer is wasted vertical space and splits the
 * internal link signal between identical anchors.
 *
 * ── Why /air-quality is one link and not thirteen ────────────────────────
 * HANDOVER-35 §4.1 asks for a footer block listing every published city.
 * That is the right shape once cities exist, but it is also thirteen more
 * rows in a footer that renders on every page, which is the opposite of
 * compact. The index groups them by zone and is one click away, so this
 * links the index and lets that page do the listing.
 *
 * Until this, /air-quality had NO incoming internal link from anywhere on
 * the site. It was reachable only from the sitemap, which is the orphan
 * condition Ahrefs has already flagged on two other pages.
 */
const pageLinks = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Pricing", href: "/compare" },
  { label: "Contact Us", href: "/contact" },
];

const resourceLinks = [
  // HANDOVER-22 §3 and §5b — the two pages that answer "what do I get?" and
  // "why you and not a clinic?", reachable from every page on the site.
  { label: "See a real assessment", href: "/sample-assessment" },
  { label: "Online consultation in Pakistan", href: "/online-skin-consultation-pakistan" },
  { label: "How an assessment works", href: "/how-assessments-work" },
  { label: "How to photograph your skin", href: "/how-to-photograph-your-skin" },
  { label: "Compare the options", href: "/compare" },
  { label: "Blog", href: "/blog" },
  { label: "Air quality and your skin", href: "/air-quality" },
  { label: "Credentials", href: "/credentials" },
  { label: "Editorial policy", href: "/editorial-policy" },
  { label: "Press", href: "/press" },
];

const socialLinks = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/glam.repairs/",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
      </svg>
    ),
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/glamrepairs/",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z" />
      </svg>
    ),
  },
  {
    label: "Facebook",
    href: "https://web.facebook.com/profile.php?id=61590698607527",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.012 4.388 11.004 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
];

function CtaSection() {
  return (
    <section className="relative overflow-hidden px-4 pt-16 sm:px-6 sm:pt-20 lg:pt-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[100%]"
        style={{
          background:
            "radial-gradient(140% 95% at 50% -5%, rgba(255,255,255,1) 0%, rgba(255,255,255,0.9) 30%, rgba(255,255,255,0.55) 55%, rgba(255,255,255,0) 85%)",
        }}
      />
      <div className="relative z-10 mx-auto max-w-3xl text-center">
        <h2 className="text-brand-primary">
          <span className="font-serif italic text-[1.625rem] sm:text-[2.4rem] lg:text-[2.8rem]">
            Healthy Skin
          </span>{" "}
          <span className="font-sans tracking-[-0.02em] text-[1.75rem] sm:text-[2.75rem] lg:text-[3.25rem]">
            starts with
          </span>{" "}
          <span className="font-serif italic text-[1.75rem] sm:text-[2.75rem] lg:text-[3.25rem]">
            understanding
          </span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl font-sans tracking-[-0.01em] text-brand-ink text-base sm:mt-5 sm:text-lg lg:text-[1.375rem]">
          {/*
            HOTFIX-36 §4.1. Two faults, both real and both sitewide: "our
            skincare specialists" is plural when there is one practitioner,
            and "treatment plan" is medical language the rest of the site
            avoids on purpose.

            §4.1's replacement copy ("Credentials tell you who is reading
            your photographs...") is not used HERE, because this block
            renders on every page including the homepage, where a sentence
            about credentials makes no sense. That copy is the closing card
            on /credentials, which is where the design put it. This block
            keeps its own job and loses the two faults.
          */}
          Let a certified practitioner read your skin and write a plan{" "}
          <span className="font-serif italic">tailored</span> to your{" "}
          <span className="font-serif italic">needs.</span>
        </p>
        <Link
          href={BOOKING_START_HREF}
          className="mt-7 inline-block rounded-full bg-brand-cream px-9 py-3.5 font-sans text-sm font-medium uppercase tracking-[0.02em] text-brand-primary transition-colors hover:bg-[#ffe9b8] sm:mt-8 sm:text-[15px]"
        >
          Get My Skin Assessment
        </Link>
      </div>

      <div className="relative z-10 mx-auto -mb-px mt-6 w-full max-w-2xl sm:mt-8">
        <Image
          src={CTA_IMAGE}
          alt="Woman with healthy, radiant skin"
          width={886}
          height={642}
          // Matches the rendered width (28rem, 34rem, 40rem caps), so a
          // tablet no longer asks for a 90vw image it shows at 544px.
          sizes="(max-width: 640px) 90vw, (max-width: 1024px) 544px, 640px"
          className="mx-auto h-auto w-full max-w-[28rem] object-contain sm:max-w-[34rem] lg:max-w-[40rem]"
          style={{
            WebkitMaskImage:
              "linear-gradient(to bottom, black 78%, transparent 100%)",
            maskImage: "linear-gradient(to bottom, black 78%, transparent 100%)",
          }}
          priority={false}
        />
      </div>
    </section>
  );
}

function FooterHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="font-serif text-base italic text-brand-primary">{children}</h3>
  );
}

function FooterLinkList({
  links,
}: {
  links: { label: string; href: string }[];
}) {
  return (
    // HOTFIX-41 §4 — each link is a 44px row on phones. The visual rhythm is
    // unchanged from `sm`, where a pointer does not need the height.
    <ul className="mt-2 sm:mt-3 sm:space-y-1.5">
      {links.map((link) => (
        <li key={link.label}>
          <Link
            href={link.href}
            className="gr-link-underline inline-flex min-h-11 min-w-11 items-center font-sans text-[15px] text-brand-ink transition-colors hover:text-brand-primary sm:min-h-0"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Footer() {
  return (
    <footer className="w-full bg-[#f3ecfb]">
      <CtaSection />

      <div className="px-4 pb-6 pt-10 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-7xl">
          {/*
            Three columns on desktop, stacked on mobile.

            The link columns used to sit in their own row BELOW this one,
            which left roughly 250px of empty space under the logo while the
            footer grew by the height of the links. Same content, same
            order on mobile, noticeably shorter page.
          */}
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
            <div className="lg:max-w-xs">
              <Image
                src={FOOTER_LOGO.src}
                alt="Glam Repairs"
                width={FOOTER_LOGO.width}
                height={FOOTER_LOGO.height}
                unoptimized
                className="h-11 w-auto sm:h-[52px]"
              />
              {/* Handover 61 Part 8.2: the positioning line that is true today. */}
              <p className="mt-4 font-serif text-base italic text-brand-primary">
                Based in Pakistan. Reading skin for clients worldwide.
              </p>
              {/*
                Handover 74 Part 3.2: the disclaimer stays, but subordinate
                (<small>, after the positioning line) and NOT opening with
                the company name. "Glam Repairs is based in Pakistan and
                provides..." read like a boilerplate company description, and
                Google was quoting it as the homepage snippet. Where the
                company is based is said by the line above.
                Handover 61 Part 7.7: this becomes conditional only once a
                PMDC-verified doctor's profile is live.
              */}
              <p className="mt-2 max-w-full sm:max-w-[24rem]">
                <small className="font-sans text-xs leading-relaxed tracking-[0.01em] text-brand-primary/70">
                  Cosmetic skincare guidance only. We do not diagnose or treat medical conditions.
                </small>
              </p>
            </div>

            {/* The columns are unbalanced by design: four short links beside
                six longer ones fills the row rather than leaving a ragged
                gap. */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:gap-x-10 lg:flex-1">
              <div>
                <FooterHeading>Pages</FooterHeading>
                <FooterLinkList links={pageLinks} />
              </div>
              <div>
                <FooterHeading>Resources</FooterHeading>
                <FooterLinkList links={resourceLinks} />
              </div>
            </div>

            <div className="lg:text-left">
              <p className="font-sans text-sm font-medium text-black">
                Connect with us at
              </p>
              <a
                href={`mailto:${contactEmail}`}
                /*
                 * `break-words` and a smaller mobile size because this
                 * string is 21 characters of serif italic and was running
                 * off the right edge of a 390px screen, where the sticky
                 * Get Started tab also sits on top of it. It is a link
                 * people tap, so it has to be fully visible.
                 */
                className="mt-1 flex min-h-11 items-center break-words pr-24 font-serif text-[1.125rem] italic tracking-[-0.02em] text-black transition-opacity hover:opacity-80 sm:pr-0 sm:text-[1.5rem] lg:text-[1.875rem]"
              >
                {contactEmail}
              </a>
              {/* HOTFIX-8 — the business number, on every page, matching the
                  Google Business Profile listing. Links come from SITE.phone;
                  never hardcode one here. Talha, 30 October 2026: the digits
                  are not printed, only the links. The Organization schema
                  still carries the number, which is what Google matches. */}
              <p className="mt-2 flex flex-wrap items-center gap-3 font-sans text-sm text-brand-ink">
                <a
                  href={`tel:${SITE.phone.e164}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-brand-primary/40 px-4 font-medium text-brand-primary transition-colors hover:bg-brand-primary hover:text-white"
                >
                  <PhoneIcon />
                  Call
                </a>
                <a
                  href={`https://wa.me/${SITE.phone.digits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-brand-primary/40 px-4 font-medium text-brand-primary transition-colors hover:bg-brand-primary hover:text-white"
                >
                  <ChatIcon />
                  WhatsApp
                </a>
              </p>
              {/* HANDOVER-11 §5 — when someone actually answers. Beneath the
                  email and phone because it qualifies both. Values come from
                  SITE.hours so the footer, the Organization schema's
                  ContactPoint and any future contact surface cannot drift.
                  (PKT) is spelled out: the site quotes USD, GBP and EUR, so
                  a visitor reading these may not know the zone. */}
              <div className="mt-4 max-w-xs text-sm text-[#242424]">
                <p className="font-medium">{SITE.hours.displayDays}</p>
                <p className="mt-0.5">{SITE.hours.displayTime}</p>
                <LocalHoursNote opens={SITE.hours.opens} closes={SITE.hours.closes} />
                <p className="mt-2 text-xs leading-relaxed text-brand-primary/70">
                  {SITE.hours.note}
                </p>
                {/* Handover 75: the registered address, which Safepay
                    requires beside the email and phone. From BUSINESS, the
                    same constant /terms and /contact print. */}
                <address className="mt-3 text-xs not-italic leading-relaxed">
                  {BUSINESS.addressLine}
                </address>
              </div>
              <ul className="mt-4 flex gap-3">
                {socialLinks.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={social.label}
                      className="flex size-11 items-center justify-center rounded-full bg-white text-brand-primary shadow-sm transition-colors hover:bg-brand-primary hover:text-white"
                    >
                      {social.icon}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-8 border-t border-brand-primary/15 pt-4">
            <div className="flex flex-col gap-2 text-xs text-brand-ink sm:flex-row sm:items-center sm:justify-between">
              <p>© 2026 Glam Repairs. All rights reserved.</p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <Link href="/privacy" className="inline-flex min-h-11 items-center transition-colors hover:text-brand-primary sm:min-h-0">
                  Privacy policy
                </Link>
                <Link href="/terms" className="inline-flex min-h-11 items-center transition-colors hover:text-brand-primary sm:min-h-0">
                  Terms &amp; Conditions
                </Link>
                {/* Handover 75: Safepay requires the refund policy to be findable from every page. */}
                <Link href="/refunds" className="inline-flex min-h-11 items-center transition-colors hover:text-brand-primary sm:min-h-0">
                  Refunds &amp; cancellations
                </Link>
                {/* Practitioner recruitment: the page is noindex, so a link here sends people, not crawl weight. */}
                <Link
                  href="/join"
                  className="inline-flex min-h-11 items-center rounded-full border border-brand-primary px-3.5 font-semibold text-brand-primary transition-colors hover:bg-brand-primary hover:text-white sm:min-h-8"
                >
                  Join as a practitioner
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
