"use client";

import { useEffect } from "react";

import { trackFunnel } from "@/lib/analytics/funnel";
import type { FunnelEvent } from "@/lib/analytics/funnelEvents";

/**
 * Fires one funnel event when it mounts (Handover 81 Part 7). Used on the
 * /pay page for checkout_start: it runs in the browser, so an email
 * scanner prefetching the signed link does not count as a visit.
 */
export default function TrackFunnelEvent({ event, leadId, s }: { event: FunnelEvent; leadId: string; s: string }) {
  useEffect(() => {
    trackFunnel(event, { leadId, s });
  }, [event, leadId, s]);
  return null;
}
