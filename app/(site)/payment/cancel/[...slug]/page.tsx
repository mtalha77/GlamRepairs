import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  cardPaymentById,
  cleanReturnParam,
  markCardPaymentCancelled,
  verifyReturnLink,
  viewCardPayment,
} from "@/lib/payments/cardCheckout";

/** Legacy /payment/cancel/... → thank-you failed (or paid if already settled). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment", robots: { index: false, follow: false } };

type Props = { params: Promise<{ slug?: string[] }> };

export default async function LegacyPaymentCancelCatchAll({ params }: Props) {
  const { slug = [] } = await params;
  const p = cleanReturnParam(slug[0]);
  const s = cleanReturnParam(slug.slice(1).join("/"));

  const row =
    /^[0-9a-f-]{36}$/.test(p) && verifyReturnLink(p, s) ? await cardPaymentById(p) : null;

  if (row) {
    const { view, providerState } = await viewCardPayment(row);
    if (view === "confirmed" || providerState === "TRACKER_ENDED") {
      redirect("/onboarding/complete?paid=1");
    }
    await markCardPaymentCancelled(row.id);
  }

  redirect("/onboarding/complete?failed=1");
}
