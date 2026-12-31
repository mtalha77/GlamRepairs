"use client";

import { usePathname } from "next/navigation";

/**
 * HANDOVER-89 §4 — three fixed, soft lights behind all content.
 *
 * CSS only (radial gradients in globals.css), static, aria-hidden and
 * pointer-events: none. Not shown where it would sit behind form fields or
 * where the design system is out of scope; blog articles get one light at
 * the top of the page, so nothing tints the reading surface.
 */
const OFF_PREFIXES = [
  "/studio",
  "/onboarding",
  "/booking",
  "/consultation/",
  "/join/apply",
  "/test",
  "/p/",
  "/preview",
  "/outreach",
];

export default function AmbientLight() {
  const pathname = usePathname() ?? "/";
  if (OFF_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;

  const isArticle = /^\/blog\/[^/]+\/?$/.test(pathname);
  if (isArticle) {
    return (
      <div aria-hidden className="ambient-light ambient-light--article">
        <span className="ambient-light__orb ambient-light__orb--lavender" />
      </div>
    );
  }

  return (
    <div aria-hidden className="ambient-light">
      <span className="ambient-light__orb ambient-light__orb--lavender" />
      <span className="ambient-light__orb ambient-light__orb--accent" />
      <span className="ambient-light__orb ambient-light__orb--peach" />
    </div>
  );
}
