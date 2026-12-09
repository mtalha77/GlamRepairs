import type { Metadata } from "next";

import PayByCardButton from "@/components/payments/PayByCardButton";
import PaymentShell from "@/components/payments/PaymentShell";
import {
  cardPaymentById,
  cleanReturnParam,
  markCardPaymentCancelled,
  signCardPay,
  verifyReturnLink,
  viewCardPayment,
} from "@/lib/payments/cardCheckout";

/**
 * Where Safepay sends a client who stopped: Handover 76 Part 5.3. Not a
 * failure page: they chose to stop. The assessment is kept exactly as it
 * was and the checkout is offered again. Never marks anything paid; if
 * Safepay had in fact taken the payment, the webhook does that.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ p?: string; s?: string }> };

export default async function PaymentCancelPage({ searchParams }: Props) {
  const raw = await searchParams;
  const p = cleanReturnParam(raw.p);
  const s = cleanReturnParam(raw.s);
  const row = /^[0-9a-f-]{36}$/.test(p) && verifyReturnLink(p, s) ? await cardPaymentById(p) : null;
  if (!row) {
    return (
      <PaymentShell title="Your assessment is saved">
        <p>Nothing was charged. Use the payment link in your confirmation email whenever you are ready.</p>
      </PaymentShell>
    );
  }

  const { view, providerState } = await viewCardPayment(row);
  if (view === "confirmed" || providerState === "TRACKER_ENDED") {
    return (
      <PaymentShell title="Your payment went through">
        <p>Safepay took the payment before you left the page. We are confirming it now and will email you, so there is nothing more to do.</p>
      </PaymentShell>
    );
  }

  // A status word on our own row, not a payment: the webhook can still
  // move it to paid if Safepay reports otherwise.
  await markCardPaymentCancelled(row.id);
  return (
    <PaymentShell title="No payment taken">
      <p>Nothing was charged and your assessment is saved. You can pay now, or come back to it later.</p>
      <PayByCardButton leadId={row.lead_id} s={signCardPay(row.lead_id)} label="Return to secure payment" />
      <p className="text-sm text-brand-gray">You can also pay by bank transfer from the button in your confirmation email.</p>
    </PaymentShell>
  );
}
