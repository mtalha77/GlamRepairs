import type { Metadata } from "next";
import { redirect } from "next/navigation";

import AutoRefresh from "@/components/payments/AutoRefresh";
import PaymentShell from "@/components/payments/PaymentShell";
import {
  cardPaymentById,
  cleanReturnParam,
  verifyReturnLink,
  viewCardPayment,
} from "@/lib/payments/cardCheckout";

/**
 * Catch-all for old path returns:
 * /onboarding/payment/success/<paymentId>/<sig...>
 * Joins leftover segments so a sig with "/" still verifies.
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

export default async function OnboardingPaymentSuccessCatchAll({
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

  const { view } = await viewCardPayment(row);
  if (view === "confirmed") redirect("/onboarding/complete?paid=1");
  if (view === "failed" || view === "mismatch") {
    redirect("/onboarding/complete?failed=1");
  }

  return (
    <PaymentShell title="Confirming your payment">
      <AutoRefresh />
      <p>Safepay is confirming your payment. This page updates on its own.</p>
    </PaymentShell>
  );
}
