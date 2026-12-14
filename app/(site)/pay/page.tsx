import type { Metadata } from "next";

import PayByCardButton from "@/components/payments/PayByCardButton";
import PaymentShell from "@/components/payments/PaymentShell";
import ProofUpload from "@/components/payments/ProofUpload";
import { leadDisplayRef } from "@/lib/leads/displayRef";
import TrackFunnelEvent from "@/components/analytics/TrackFunnelEvent";
import { cardEligibility, verifyCardPayLink } from "@/lib/payments/cardCheckout";
import { toMinorUnits } from "@/lib/payments/minorUnits";
import { leadForPay, payState, proofsForLead } from "@/lib/payments/proof";
import { formatMoney } from "@/lib/pricing/money";
import { BUSINESS, PAYMENT } from "@/lib/seo/site";

/**
 * /pay?l=<lead>&s=<signature>: the one page where a client pays and, for a
 * bank transfer, uploads the proof (Handover 78). Linked from the
 * confirmation email's single button and from the completion screen.
 *
 * No login: the signature ties the link to one assessment, and the amount
 * comes from the assessment, never the link. Card appears only while
 * PAYMENTS_CARD_ENABLED allows it (Handover 76); bank transfer always.
 * Nothing here tells anyone to use WhatsApp.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Pay for your assessment",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = { searchParams: Promise<{ l?: string; s?: string }> };

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-brand-lavender/50 py-2 text-sm last:border-0">
      <span className="text-brand-gray">{label}</span>
      <span className="break-all text-right font-semibold text-brand-ink">{value}</span>
    </div>
  );
}

const day = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" });

export default async function PayPage({ searchParams }: Props) {
  const { l = "", s = "" } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(l) || !verifyCardPayLink(l, s)) {
    return (
      <PaymentShell title="This payment link is not valid">
        <p>Please use the button in your confirmation email, or reply to that email and we will send a new link.</p>
      </PaymentShell>
    );
  }

  const lead = await leadForPay(l);
  const state = payState(lead);
  if (state === "not_found") {
    return (
      <PaymentShell title="We could not find your assessment">
        <p>Write to {BUSINESS.email} and we will sort it out.</p>
      </PaymentShell>
    );
  }
  if (state === "paid") {
    return (
      <PaymentShell title="Payment confirmed">
        <p>Thank you. Your practitioner is writing your assessment, and your report arrives by email within 24 hours.</p>
      </PaymentShell>
    );
  }
  if (state === "nothing_to_pay") {
    return (
      <PaymentShell title="Nothing to pay">
        <p>Your assessment is covered. Your report arrives by email within 24 hours.</p>
      </PaymentShell>
    );
  }

  const currency = (lead!.currency ?? "PKR").toUpperCase();
  let amount: string | null = null;
  try {
    amount = formatMoney(toMinorUnits(Number(lead!.final_price), currency), currency, 2);
  } catch {
    amount = null;
  }
  const reference = leadDisplayRef(lead!.session_id);
  const [card, proofs] = await Promise.all([cardEligibility(l), proofsForLead(l)]);
  const pending = proofs.filter((p) => p.status === "pending");
  const pakistan = currency === "PKR";
  const ask =
    `mailto:${BUSINESS.email}?subject=${encodeURIComponent(`Transfer details${reference ? ` for ${reference}` : ""}`)}` +
    `&body=${encodeURIComponent(`Hi, I would like to pay ${amount ?? "for my assessment"} by international bank transfer.${reference ? ` My reference is ${reference}.` : ""}`)}`;

  return (
    <PaymentShell title="Pay for your assessment">
      {/* Handover 81 Part 7: checkout_start, in the browser only. */}
      <TrackFunnelEvent event="checkout_start" leadId={l} s={s} />
      <div className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
        <p className="text-sm text-brand-gray">Amount</p>
        <p className="mt-1 font-serif text-3xl text-brand-ink">{amount ?? "See your confirmation email"}</p>
        <p className="mt-1 text-sm text-brand-gray">One payment, not a subscription.</p>
        {card.ok ? (
          <div className="mt-5">
            <PayByCardButton leadId={l} s={s} label={amount ? `Pay ${amount} by card` : "Pay by card"} />
            <p className="mt-2 text-center text-xs text-brand-gray">
              On Safepay&apos;s secure page. We never see your card details.
            </p>
          </div>
        ) : null}
      </div>

      {pending.length ? (
        <div className="rounded-2xl bg-brand-purple-soft px-5 py-4">
          <p className="font-semibold text-brand-ink">We have your screenshot</p>
          <p className="mt-1 text-sm">
            Received {day(pending[0].created_at)}. We check transfers within {PAYMENT.confirmationWindow}, and your
            report arrives within 24 hours of that. There is nothing more to do.
          </p>
        </div>
      ) : null}

      <section className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
        <h2 className="font-serif text-xl text-brand-primary">{card.ok ? "Or pay by bank transfer" : "Pay by bank transfer"}</h2>
        {pakistan ? (
          <>
            <p className="mt-2 text-sm">
              Transfer {amount ?? "the amount above"} to this account, then upload the screenshot below.
            </p>
            <p className="mt-3 rounded-xl bg-brand-lavender/25 px-3.5 py-2.5 text-xs leading-relaxed text-brand-gray">
              {PAYMENT.ownerDisclosure}
            </p>
            <div className="mt-3">
              <Row label="Bank" value={PAYMENT.bank} />
              <Row label="Title" value={PAYMENT.accountTitle} />
              <Row label="Account" value={PAYMENT.accountNumber} />
              <Row label="IBAN" value={PAYMENT.iban} />
              {reference ? <Row label="Reference for the note" value={reference} /> : null}
            </div>
          </>
        ) : (
          <p className="mt-2 text-sm">
            From outside Pakistan, payment is by international bank transfer.{" "}
            <a href={ask} className="font-semibold text-brand-primary underline underline-offset-2">
              Email us for the account details
            </a>
            , then upload the screenshot below.{reference ? ` Your reference is ${reference}.` : ""}
          </p>
        )}
        <div className="mt-5">
          <ProofUpload leadId={l} s={s} label={pending.length ? "Upload another screenshot" : "Upload payment screenshot"} />
          <p className="mt-2 text-center text-xs text-brand-gray">A screenshot or photo, or a PDF, up to 4 MB.</p>
        </div>
      </section>
    </PaymentShell>
  );
}
