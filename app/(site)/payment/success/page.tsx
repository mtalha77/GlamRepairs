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

/** Query-style legacy return: /payment/success?p=&s= → thank you flow. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ p?: string; s?: string; tracker?: string }> };

export default async function PaymentSuccessPage({ searchParams }: Props) {
  const raw = await searchParams;
  const p = cleanReturnParam(raw.p);
  const s = cleanReturnParam(raw.s);
  const tracker = cleanReturnParam(raw.tracker) || undefined;
  const row = /^[0-9a-f-]{36}$/.test(p) && verifyReturnLink(p, s) ? await cardPaymentById(p) : null;
  if (!row || (tracker && row.tracker && tracker !== row.tracker)) {
    redirect("/onboarding/complete?failed=1");
  }

  const { view } = await viewCardPayment(row);

  if (view === "confirmed") {
    redirect("/onboarding/complete?paid=1");
  }
  if (view === "failed" || view === "mismatch") {
    redirect(
      `/onboarding/complete?failed=1&p=${encodeURIComponent(p)}&s=${encodeURIComponent(s)}`,
    );
  }

  return (
    <PaymentShell title="Confirming your payment">
      <AutoRefresh />
      <p>
        Safepay is confirming your payment with us. This usually takes a few seconds, and this
        page updates on its own.
      </p>
    </PaymentShell>
  );
}
