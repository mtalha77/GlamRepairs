"use client";

import { useEffect } from "react";

import { trackEnquiry } from "@/lib/analytics/funnel";

/**
 * Handover 81 Part 7: enquiry clicks are tracked separately from sales.
 * One delegated listener catches every call, WhatsApp and email link on
 * the public site, wherever it is rendered, and sends `enquiry_click` to
 * GA4. It is never a conversion and never a funnel step.
 */
export default function EnquiryClickTracker() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute("href") ?? "";
      const channel = href.startsWith("tel:")
        ? "call"
        : /^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)
          ? "whatsapp"
          : href.startsWith("mailto:")
            ? "email"
            : null;
      if (channel) trackEnquiry(channel, window.location.pathname);
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
