import type { Metadata } from "next";
import Link from "next/link";

import AutoRefresh from "@/components/payments/AutoRefresh";
import PayByCardButton from "@/components/payments/PayByCardButton";
import PaymentShell from "@/components/payments/PaymentShell";
import {
  cardPaymentById,
  cleanReturnParam,
  signCardPay,
  verifyReturnLink,
  viewCardPayment,
} from "@/lib/payments/cardCheckout";

/**
 * Where Safepay sends the client after paying: Handover 76 Part 5.3.
 *
 * ⚠️ READ ONLY. Safepay appends ?tracker=, and anyone can type that URL, so
 * arriving here proves nothing and this page never writes a payment or a
 * lead. It shows what our row says, asking Safepay's reporter API only to
 * word the waiting state. Only a signature-verified webhook marks a lead
 * paid (lib/payments/webhookHandler.ts).
 *
 * "Still processing" is normal, not an error: the webhook can land after
 * the client does, so that state refreshes itself.
 */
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
  // The tracker Safepay appends must be this row's, or the link was edited.
  if (!row || (tracker && row.tracker && tracker !== row.tracker)) {
    return (
      <PaymentShell title="We could not find this payment">
        <p>If you were charged, reply to your confirmation email with the time of the payment and we will sort it out.</p>
      </PaymentShell>
    );
  }

  const { view } = await viewCardPayment(row);

  if (view === "confirmed") {
    return (
      <PaymentShell title="Payment received">
        <p>Thank you. Your payment is confirmed and your assessment begins now. We have emailed you a confirmation with a link to your account.</p>
        <p>
          <Link href="/account" className="font-semibold text-brand-primary underline underline-offset-2">
            Go to your account
          </Link>
        </p>
      </PaymentShell>
    );
  }
  if (view === "mismatch") {
    return (
      <PaymentShell title="We need to check this payment">
        <p>Your payment reached us but did not match the amount for your assessment. We will check it and message you. Please do not pay again.</p>
      </PaymentShell>
    );
  }
  if (view === "failed") {
    return (
      <PaymentShell title="The payment did not go through">
        <p>Your card was not charged. You can try again, or use a different card.</p>
        <PayByCardButton leadId={row.lead_id} s={signCardPay(row.lead_id)} label="Try the card payment again" />
      </PaymentShell>
    );
  }
  return (
    <PaymentShell title="Confirming your payment">
      <AutoRefresh />
      <p>Safepay is confirming your payment with us. This usually takes a few seconds, and this page updates on its own.</p>
      <p className="text-sm text-brand-gray">If it has not updated within a few minutes, please do not pay again. Reply to your confirmation email and we will check.</p>
    </PaymentShell>
  );
}
