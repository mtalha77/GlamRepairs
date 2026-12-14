"use client";

import type { FunnelEvent } from "@/lib/analytics/funnelEvents";
import { isMetaTrackingAllowed } from "@/lib/analytics/meta";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const sent = new Set<string>();

function onceOnly(key: string): boolean {
  try {
    if (sent.has(key) || sessionStorage.getItem(`funnel:${key}`)) return false;
    sessionStorage.setItem(`funnel:${key}`, "1");
  } catch {
    if (sent.has(key)) return false;
  }
  sent.add(key);
  return true;
}

/**
 * A funnel step from the browser (Handover 81 Part 7): to GA4 as an event
 * and to /api/funnel/event for the studio drop-off view. Once per browser
 * session per event; the server deduplicates again on its own key.
 * assessment_submit is recorded by the server, so only GA4 hears it here.
 */
export function trackFunnel(
  event: FunnelEvent,
  ids: { sessionId?: string | null; leadId?: string; s?: string; plan?: string | null },
) {
  if (typeof window === "undefined" || event === "payment_success") return;
  if (!isMetaTrackingAllowed(window.location.pathname)) return;
  if (!onceOnly(`${event}:${ids.sessionId ?? ids.leadId ?? ""}`)) return;

  window.gtag?.("event", event, ids.plan ? { plan: ids.plan } : {});
  if (event === "assessment_submit") return;

  void fetch("/api/funnel/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({ event, path: window.location.pathname, ...ids }),
  }).catch(() => {});
}

/** Enquiry clicks (call, WhatsApp, email): GA4 only, separate from sales. */
export function trackEnquiry(channel: "call" | "whatsapp" | "email", placement: string) {
  if (typeof window === "undefined") return;
  if (!isMetaTrackingAllowed(window.location.pathname)) return;
  window.gtag?.("event", "enquiry_click", { channel, placement });
}
