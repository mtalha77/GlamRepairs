"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Handover 81 Part 0: one POST /view per page load.
 *
 * The package sends one pageview per route change. This guard drops a
 * pageview for the same URL within two seconds of the last one, so a
 * double mount, a same-URL router.replace or a re-render can never count a
 * visit twice. Real navigations, including back to the same page later,
 * still count.
 */
let last: { url: string; at: number } | null = null;

function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  if (event.type !== "pageview") return event;
  const now = Date.now();
  if (last && last.url === event.url && now - last.at < 2000) return null;
  last = { url: event.url, at: now };
  return event;
}

export default function VercelAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
