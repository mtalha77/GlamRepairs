import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  cardPaymentById,
  cleanReturnParam,
  markCardPaymentCancelled,
  verifyReturnLink,
  viewCardPayment,
} from "@/lib/payments/cardCheckout";

/**
 * Catch-all for old path cancels:
 * /onboarding/payment/cancel/<paymentId>/<sig...>
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Payment",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{ tracker?: string }>;
};

export default async function OnboardingPaymentCancelCatchAll({
  params,
  searchParams,
}: Props) {
  const { slug = [] } = await params;
  const { tracker: rawTracker } = await searchParams;
  const p = cleanReturnParam(slug[0]);
  const s = cleanReturnParam(slug.slice(1).join("/"));
  const tracker = cleanReturnParam(rawTracker) || undefined;

  const row =
    /^[0-9a-f-]{36}$/.test(p) && verifyReturnLink(p, s) ? await cardPaymentById(p) : null;

  if (!row || (tracker && row.tracker && tracker !== row.tracker)) {
    redirect("/onboarding/complete?failed=1");
  }

  const { view, providerState } = await viewCardPayment(row);
  if (view === "confirmed" || providerState === "TRACKER_ENDED") {
    redirect("/onboarding/complete?paid=1");
  }

  await markCardPaymentCancelled(row.id);
  redirect("/onboarding/complete?failed=1");
}
