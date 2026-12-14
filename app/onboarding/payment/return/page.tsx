import type { Metadata } from "next";
import { redirect } from "next/navigation";

import AutoRefresh from "@/components/payments/AutoRefresh";
import PaymentShell from "@/components/payments/PaymentShell";
import {
  cardPaymentById,
  cleanReturnParam,
  markCardPaymentCancelled,
  verifyReturnLink,
  viewCardPayment,
} from "@/lib/payments/cardCheckout";

/**
 * Single Safepay return URL (query params). Path-based returns 404'd when
 * Safepay or the browser split the signature across extra segments.
 *
 *   /onboarding/payment/return?result=success&p=<paymentId>&s=<sig>
 *   /onboarding/payment/return?result=cancel&p=<paymentId>&s=<sig>
 *
 * Safepay may append a second `?order_id=` / `?tracker=` — cleanReturnParam
 * strips that junk from `s` before verify.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Payment",
  robots: { index: false, follow: false },
};

type Props = {
  searchParams: Promise<{
    result?: string;
    p?: string;
    s?: string;
    tracker?: string;
    order_id?: string;
  }>;
};

export default async function OnboardingPaymentReturnPage({ searchParams }: Props) {
  const raw = await searchParams;
  const result = (raw.result ?? "success").toLowerCase();
  const p = cleanReturnParam(raw.p);
  const s = cleanReturnParam(raw.s);
  const tracker = cleanReturnParam(raw.tracker) || undefined;

  const row =
    /^[0-9a-f-]{36}$/.test(p) && verifyReturnLink(p, s) ? await cardPaymentById(p) : null;

  if (!row || (tracker && row.tracker && tracker !== row.tracker)) {
    redirect("/onboarding/complete?failed=1");
  }

  if (result === "cancel") {
    const { view, providerState } = await viewCardPayment(row);
    if (view === "confirmed" || providerState === "TRACKER_ENDED") {
      redirect("/onboarding/complete?paid=1");
    }
    await markCardPaymentCancelled(row.id);
    redirect("/onboarding/complete?failed=1");
  }

  const { view } = await viewCardPayment(row);

  if (view === "confirmed") {
    redirect("/onboarding/complete?paid=1");
  }
  if (view === "failed" || view === "mismatch") {
    redirect("/onboarding/complete?failed=1");
  }

  return (
    <PaymentShell title="Confirming your payment">
      <AutoRefresh />
      <p>
        Safepay is confirming your payment with us. This usually takes a few
        seconds, and this page updates on its own.
      </p>
    </PaymentShell>
  );
}
