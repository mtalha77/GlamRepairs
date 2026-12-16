"use client";

import { useState, useTransition } from "react";

import { resendConfirmationEmail, type ResendResult } from "@/lib/studio/resendConfirmation";

/**
 * Re-sends the client's confirmation: "assessment submitted" when paid or
 * nothing is owed, "one step left" with a card payment link when payment is
 * still due. Asks once before sending, because it emails a real client.
 */
export default function ResendConfirmationButton({ leadId, paymentDue }: { leadId: string; paymentDue: boolean }) {
  const [result, setResult] = useState<ResendResult | null>(null);
  const [pending, start] = useTransition();
  const what = paymentDue ? "the confirmation with a card payment link" : "the \"assessment submitted\" confirmation";
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        className="min-h-10 rounded-lg border border-brand-border-light px-3 py-1.5 text-sm text-brand-ink hover:border-brand-primary disabled:opacity-50"
        onClick={() => {
          if (!window.confirm(`Email ${what} to this client now?`)) return;
          start(async () => setResult(await resendConfirmationEmail(leadId)));
        }}
      >
        {pending ? "Sending…" : "Resend confirmation"}
      </button>
      <p className="text-xs text-brand-gray">Sends {what}.</p>
      {result ? (
        <p
          role={result.ok ? "status" : "alert"}
          className={`rounded-xl px-3 py-2 text-sm ${result.ok ? "bg-brand-success/15 text-brand-success-strong" : "bg-brand-error/10 text-brand-error-strong"}`}
        >
          {result.ok ? result.message : result.error}
        </p>
      ) : null}
    </div>
  );
}
