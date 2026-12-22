import { logClientEmail } from "@/lib/email/logClientEmail";
import { clientReplyTo } from "@/lib/email/replyTo";
import { escapeHtml, getResendConfig } from "@/lib/email/resendClient";
import { leadDisplayRef } from "@/lib/leads/displayRef";
import { reportWithinPhrase } from "@/lib/leads/reportDeadline";
import { SITE } from "@/lib/seo/site";

/**
 * Email 1 of 2: the confirmation.
 *
 * Payment is by card (Safepay) on the confirmation page. No bank transfer.
 * The signed card-only /pay link is included only when a caller passes
 * payUrl: the studio's "Resend confirmation" does, because by then the
 * client has left the page they would otherwise pay on.
 */

export type PlanThankYouPayload = {
  fullName?: string | null;
  email?: string | null;
  planName?: string | null;
  planPrice?: string | null;
  selectedPlan?: string | null;
  sessionId?: string | null;
  leadId?: string | null;
  /** False when nothing is owed (a gift covered it, or the free plan). */
  showBankDetails?: boolean;
  international?: boolean;
  /** The signed card-only /pay link. Only the studio resend passes it. */
  payUrl?: string | null;
  /** @deprecated read when payUrl is absent. */
  cardPayUrl?: string | null;
};

export async function sendPlanThankYouEmail(
  payload: PlanThankYouPayload,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const config = getResendConfig();
  const email = payload.email?.trim();
  if (!config || !email || !email.includes("@")) {
    return { ok: false, message: "Resend is not configured or email is missing." };
  }

  const first = payload.fullName?.trim().split(/\s+/)[0] || "there";
  const amount = payload.planPrice?.trim() || null;
  const reference = leadDisplayRef(payload.sessionId);
  const isPaidPlan = Boolean(payload.selectedPlan && payload.selectedPlan !== "free");
  const paymentDue = isPaidPlan && payload.showBankDetails !== false;

  // Paid-plan thank-you is sent only after payment (showBankDetails false).
  const subject = paymentDue
    ? "We have your assessment: one step left"
    : "Thank you, your assessment is submitted";
  // The free Skin Starter has no payment and no photographs, so neither is
  // mentioned to it (it used to be told "Your payment is confirmed").
  const isFree = !isPaidPlan;
  const opening = paymentDue
    ? `Hi ${first}, we have your answers and photographs saved.`
    : isFree
      ? `Hi ${first}, thank you. Your Skin Starter answers have been submitted.`
      : `Hi ${first}, thank you. Your payment is confirmed and your assessment has been submitted.`;
  const payUrl = payload.payUrl ?? null;
  const due = payUrl
    ? amount
      ? `To submit, pay ${amount} by card:`
      : "To submit, pay by card:"
    : amount
      ? `To submit, pay ${amount} by card on the page you just completed.`
      : "To submit, pay by card on the page you just completed.";
  // Handover 87: 48 hours for the free plan, 24 for paid (lib/leads/reportDeadline).
  const within = reportWithinPhrase(payload.selectedPlan);
  const after = paymentDue
    ? `Your practitioner starts once payment is confirmed, and your report arrives ${within} of that.`
    : isFree
      ? `Your practitioner reads them in the order they arrive, and your written report arrives ${within}.`
      : `Your practitioner is reading them now, and your report arrives ${within}.`;
  const refLine = reference ? `Your reference is ${reference}.` : "";
  // Handover 81 Part 6. A retake is the most common delay; the guide is
  // where we would point anyone asked for one.
  const photoGuideUrl = `${SITE.url}/how-to-photograph-your-skin`;
  const photoLine = "If a photograph is too dark or blurred to read, we will email you to ask for another. This shows how to take one:";

  const text = [
    opening,
    "",
    ...(paymentDue ? [due, ...(payUrl ? [payUrl] : []), ""] : []),
    after,
    "",
    ...(refLine ? [refLine] : []),
    ...(isFree ? [] : [photoLine, photoGuideUrl]),
    "",
    "Questions? Reply to this email and a person will answer.",
    "",
    "The GlamRepairs Team",
  ].join("\n");

  const dueHtml = paymentDue
    ? payUrl
      ? `<p style="margin: 0 0 6px;">${escapeHtml(due)}</p>
         <p style="margin: 0 0 18px;"><a href="${escapeHtml(payUrl)}" style="display: inline-block; background: #662d91; color: #ffffff; text-decoration: none; padding: 13px 26px; border-radius: 999px; font-weight: 600;">Pay by card</a></p>`
      : `<p style="margin: 0 0 18px;">${escapeHtml(due)}</p>`
    : "";

  const { data: sent, error } = await config.resend.emails.send({
    from: config.from,
    to: [email],
    replyTo: await clientReplyTo(),
    subject,
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.6; color: #2b2b2b; max-width: 520px;">
        <p style="margin: 0 0 14px; font-size: 16px;">${escapeHtml(opening)}</p>
        ${dueHtml}
        <p style="margin: 0 0 14px;">${escapeHtml(after)}</p>
        ${refLine ? `<p style="margin: 0 0 14px; color: #4a4a4a;">${escapeHtml(refLine)}</p>` : ""}
        ${isFree ? "" : `<p style="margin: 0 0 14px; color: #4a4a4a;">${escapeHtml(photoLine)} <a href="${escapeHtml(photoGuideUrl)}" style="color: #662d91;">how to photograph your skin</a>.</p>`}
        <p style="margin: 0 0 14px; color: #4a4a4a;">Questions? Reply to this email and a person will answer.</p>
        <p style="margin: 20px 0 0; color: #4a4a4a;">The GlamRepairs Team</p>
      </div>
    `,
    text,
  });

  await logClientEmail({
    leadId: payload.leadId,
    toEmail: email,
    subject,
    // The pay link is a signed credential; the record keeps the wording.
    body: payUrl ? text.split(payUrl).join("[pay link]") : text,
    kind: "welcome",
    templateKey: "plan_thank_you",
    resendId: sent?.id ?? null,
    error: error?.message ?? null,
  });

  if (error) {
    console.error("[sendPlanThankYouEmail]", error);
    return { ok: false, message: error.message };
  }
  return { ok: true };
}
