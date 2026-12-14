import { logClientEmail } from "@/lib/email/logClientEmail";
import { clientReplyTo } from "@/lib/email/replyTo";
import { escapeHtml, getResendConfig } from "@/lib/email/resendClient";
import { leadDisplayRef } from "@/lib/leads/displayRef";
import { SITE } from "@/lib/seo/site";

/**
 * Email 1 of 2: the confirmation (Handover 78, 3 December 2026).
 *
 * The old welcome email and the payment-confirmed email landed minutes
 * apart saying nearly the same thing; this is the one that remains. It is
 * sent when the form is completed, and:
 *
 *   payment due   one button, "Pay for your assessment", to the signed /pay
 *                 page (card when live, bank details, and the upload field
 *                 for a transfer screenshot). Nothing else competes.
 *   nothing due   no button. We have it, and the report arrives in 24 hours.
 *
 * Nothing here tells a client to use WhatsApp: payment proof is uploaded
 * on the /pay page. Written for a phone: short subject, the point in the
 * first line, the button above the fold. Replies go to a person.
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
  /** The signed /pay link. Present whenever payment is due. */
  payUrl?: string | null;
  /** @deprecated the same link under its first name; read when payUrl is absent. */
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
  const payUrl = payload.payUrl ?? payload.cardPayUrl ?? null;
  const paymentDue = isPaidPlan && payload.showBankDetails !== false && Boolean(payUrl);

  const subject = paymentDue ? "We have your assessment: one step left" : "We have your assessment";
  const opening = `Hi ${first}, we have your assessment and your photographs.`;
  const due = amount ? `To start, pay ${amount}.` : "To start, pay for your assessment.";
  const after = paymentDue
    ? "Your practitioner starts as soon as the payment is confirmed, and your report arrives within 24 hours of that."
    : "Your practitioner is reading them now, and your report arrives within 24 hours.";
  const refLine = reference ? `Your reference is ${reference}.` : "";
  // Handover 81 Part 6. A retake is the most common delay; the guide is
  // where we would point anyone asked for one.
  const photoGuideUrl = `${SITE.url}/how-to-photograph-your-skin`;
  const photoLine = "If a photograph is too dark or blurred to read, we will email you to ask for another. This shows how to take one:";

  const text = [
    opening,
    "",
    ...(paymentDue ? [`${due} Card or bank transfer, on one page:`, payUrl!, ""] : []),
    after,
    "",
    ...(refLine ? [refLine] : []),
    photoLine,
    photoGuideUrl,
    "",
    "Questions? Reply to this email and a person will answer.",
    "",
    "The GlamRepairs Team",
  ].join("\n");

  const button = paymentDue
    ? `<p style="margin: 0 0 6px;">${escapeHtml(due)} Card or bank transfer, on one page.</p>
       <p style="margin: 0 0 18px;"><a href="${escapeHtml(payUrl!)}" style="display: inline-block; background: #662d91; color: #ffffff; text-decoration: none; padding: 13px 26px; border-radius: 999px; font-weight: 600;">Pay for your assessment</a></p>`
    : "";

  const { data: sent, error } = await config.resend.emails.send({
    from: config.from,
    to: [email],
    replyTo: await clientReplyTo(),
    subject,
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.6; color: #2b2b2b; max-width: 520px;">
        <p style="margin: 0 0 14px; font-size: 16px;">${escapeHtml(opening)}</p>
        ${button}
        <p style="margin: 0 0 14px;">${escapeHtml(after)}</p>
        ${refLine ? `<p style="margin: 0 0 14px; color: #4a4a4a;">${escapeHtml(refLine)}</p>` : ""}
        <p style="margin: 0 0 14px; color: #4a4a4a;">${escapeHtml(photoLine)} <a href="${escapeHtml(photoGuideUrl)}" style="color: #662d91;">how to photograph your skin</a>.</p>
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
