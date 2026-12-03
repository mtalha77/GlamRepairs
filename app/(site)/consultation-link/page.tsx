import type { Metadata } from "next";

import PaymentShell from "@/components/payments/PaymentShell";
import { BUSINESS } from "@/lib/seo/site";

/** Where a join link lands when it cannot open the call (Handover 78). */
export const metadata: Metadata = { title: "Your consultation", robots: { index: false, follow: false } };

const COPY: Record<string, { title: string; body: string }> = {
  cancelled: { title: "This consultation was cancelled", body: "If you did not expect that, reply to your consultation email and we will rebook it." },
  "no-link": { title: "Your video link is not ready yet", body: "It will be emailed to you before the call. If the call is about to start, reply to your consultation email." },
  ended: { title: "This consultation has ended", body: "The video room closes after the call. Reply to your consultation email if you need anything." },
  invalid: { title: "This link is not valid", body: "Please use the button in your latest consultation email." },
};

export default async function ConsultationLinkPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r = "invalid" } = await searchParams;
  const copy = COPY[r] ?? COPY.invalid;
  return (
    <PaymentShell title={copy.title}>
      <p>{copy.body}</p>
      <p className="text-sm text-brand-gray">Or write to {BUSINESS.email}.</p>
    </PaymentShell>
  );
}
