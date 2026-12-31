"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Glass from "@/components/design/Glass";
import Logo, { NAVBAR_LOGO_COLOR_CLASS } from "@/components/home/Logo";

export const onboardingHref = "/onboarding/step/1";

/**
 * HANDOVER-89 — the nav is the floating glass layer (level 3). Every pill is
 * 48px tall, the tap-target floor. Links are ink; the active one is the only
 * purple in the row. Get Started is the ghost button: the page's own call to
 * action is the one primary button on screen.
 *
 * Budget at 1024px (the lg breakpoint): bar 992px, minus 48px padding, logo
 * ~120px, Get Started ~150px and two 24px gaps leaves ~626px; today's five
 * links need ~545px at 14px uppercase.
 */
const navLinkPill =
  "inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full px-4 font-sans text-sm uppercase tracking-wide transition-colors";

export type NavLink = {
  label: string;
  href: string;
  /**
   * Shown in the desktop pill row, where horizontal space is the binding
   * constraint (see navLinkPill). Falls back to `label`. The full label is
   * always used in the mobile menu, which has the width for it.
   */
  shortLabel?: string;
};

export const navLinks: NavLink[] = [
  { label: "About", href: "/about" },
  // Talha, 30 October 2026: the practitioners, beside About.
  { label: "Practitioners", href: "/practitioners" },
  /**
   * HANDOVER-22 §3 — between About and Pricing on purpose. A visitor who has
   * just read who we are and is about to see a price is exactly the person
   * who needs to know what the price buys, and the sample answers that
   * better than the pricing page can.
   */
  {
    label: "See a real assessment",
    href: "/sample-assessment",
    shortLabel: "Sample",
  },
  { label: "Pricing", href: "/compare" },
  { label: "Contact", href: "/contact" },
];

type NavbarProps = {
  className?: string;
  /**
   * Kept for callers; since HANDOVER-89 both themes render the same glass
   * bar, which reads on a photograph and on a plain page alike.
   */
  theme?: "dark" | "light";
};

export default function Navbar({ className = "" }: NavbarProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);
  /**
   * Handover 86 item 4: the menu grows out of the button that opened it.
   * Runs before the first paint of the panel, so @starting-style animates
   * from the right point.
   */
  const originFromTrigger = (panel: HTMLElement | null) => {
    const trigger = burgerRef.current;
    if (!panel || !trigger) return;
    const t = trigger.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    panel.style.setProperty("--origin", `${Math.round(t.left + t.width / 2 - p.left)}px ${Math.round(t.top + t.height / 2 - p.top)}px`);
  };
  const closeMenu = () => setMenuOpen(false);

  /*
   * Closes the menu on navigation (HOTFIX-25 §1.1). The nav lives in the
   * shared (site) layout and persists across every public navigation, so
   * this effect is the only thing that closes the panel, including on
   * browser back/forward. Do not delete it to satisfy
   * react-hooks/set-state-in-effect.
   */
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const isLinkActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const linkPillClass = (active: boolean) =>
    `${navLinkPill} ${
      active
        ? "bg-brand-purple-soft text-brand-primary"
        : "text-brand-ink hover:text-brand-primary"
    }`;

  return (
    /*
     * A <header>, not a <nav> (HOTFIX-25 §1.1): this is the site's banner
     * landmark. The two link rows inside are the <nav>s, never both exposed
     * (desktop is display:none below lg; mobile renders only when open).
     *
     * HANDOVER-89: fixed, inset 8px on a phone and 16px from md, so it floats
     * over the page. The header itself lets clicks through; only the bar
     * takes them.
     */
    <header
      className={`pointer-events-none fixed inset-x-0 top-0 z-40 px-2 pt-2 md:px-4 md:pt-4 ${className}`.trim()}
    >
      <Glass
        level={3}
        keepBlur
        className="pointer-events-auto relative mx-auto flex h-16 max-w-content items-center"
      >
        <nav aria-label="Main" className="hidden h-full w-full items-center gap-6 px-6 lg:flex">
          <Link href="/" aria-label="Glam Repairs home" className="shrink-0">
            <Logo className={NAVBAR_LOGO_COLOR_CLASS} variant="color" />
          </Link>

          <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                aria-current={isLinkActive(link.href) ? "page" : undefined}
                className={linkPillClass(isLinkActive(link.href))}
              >
                {link.shortLabel ?? link.label}
              </Link>
            ))}
          </div>

          <Link href={onboardingHref} className="btn-ghost shrink-0">
            Get Started
          </Link>
        </nav>

        <div className="flex h-full w-full items-center justify-between pl-4 pr-2 lg:hidden">
          <Link href="/" aria-label="Glam Repairs home" className="inline-flex min-h-12 items-center">
            <Logo className={NAVBAR_LOGO_COLOR_CLASS} variant="color" />
          </Link>

          <button
            ref={burgerRef}
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className="flex min-h-12 min-w-12 items-center justify-center text-brand-primary"
          >
            <span className={`burger-toggle ${menuOpen ? "is-open" : ""}`} aria-hidden>
              <span className="burger-bar burger-bar--top" />
              <span className="burger-bar burger-bar--middle" />
              <span className="burger-bar burger-bar--bottom" />
            </span>
          </button>
        </div>
      </Glass>

      {menuOpen ? (
        <>
          <button
            type="button"
            aria-label="Close menu"
            onClick={closeMenu}
            className="pointer-events-auto fixed inset-0 -z-10 bg-brand-ink/20 lg:hidden"
          />
          {/* Beside the bar, not inside it: a backdrop-filter parent would
              trap the fixed overlay above and clip this panel's backdrop.
              Level 3 without keepBlur, so a phone still has one blurred
              element. */}
          <Glass
            as="nav"
            level={3}
            ref={originFromTrigger}
            aria-label="Main (mobile)"
            className="gr-pop pointer-events-auto absolute right-2 top-20 flex w-56 flex-col gap-2 p-4 md:right-4 md:top-22 lg:hidden"
          >
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={closeMenu}
                aria-current={isLinkActive(link.href) ? "page" : undefined}
                className={`${navLinkPill} ${
                  isLinkActive(link.href)
                    ? "bg-brand-purple-soft text-brand-primary"
                    : "text-brand-ink hover:bg-brand-purple-soft"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <Link href={onboardingHref} onClick={closeMenu} className="btn-primary">
              Get Started
            </Link>
          </Glass>
        </>
      ) : null}
    </header>
  );
}
