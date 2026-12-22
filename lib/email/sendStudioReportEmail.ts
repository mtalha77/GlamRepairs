import { clientReplyTo } from "@/lib/email/replyTo";
import { escapeHtml, getResendConfig } from "@/lib/email/resendClient";

/**
 * Email 2 of 2: the report (Handover 78). One action, one button: read
 * your report. The report opens in the browser from a signed, expiring
 * link; it is never attached. The gift code, which used to compete here,
 * is on the report page instead.
 */
export type StudioReportEmailPayload = {
  toEmail: string;
  customerName?: string | null;
  /** The signed /r/ link (lib/clients/reportLink.ts). */
  reportUrl: string;
  /** Who wrote it, so the reply has a person to go to. */
  authorName?: string | null;
  /**
   * Handover 87 §4: a free Skin Starter link to pass on (lib/referrals/
   * starterShare). Absent while the free plan is closed, and the email then
   * keeps its single action.
   */
  shareUrl?: string | null;
};

export async function sendStudioReportEmail(
  payload: StudioReportEmailPayload,
): Promise<
  { ok: true; resendId: string | null; subject: string; text: string } | { ok: false; message: string }
> {
  const config = getResendConfig();
  const toEmail = payload.toEmail.trim();

  if (!config) {
    return { ok: false, message: "Email is not configured." };
  }
  if (!toEmail.includes("@")) {
    return { ok: false, message: "A valid customer email is required." };
  }

  const first = payload.customerName?.trim().split(/\s+/)[0] || "there";
  const author = payload.authorName?.trim().split(/\s+/)[0];
  const subject = "Your skin report is ready";
  const url = payload.reportUrl;
  const share = payload.shareUrl ?? null;
  const shareLine =
    "Know someone whose skin is bothering them? This link gives them a free Skin Starter, a written skin report from a certified practitioner:";

  const text = [
    `Hi ${first},`,
    "",
    `Your report is ready${author ? `. ${author} wrote it from your photographs and answers` : ""}.`,
    "",
    `Read your report: ${url}`,
    "",
    "Start with the morning and night routine exactly as written. If anything stings or irritates, stop and reply to this email.",
    "",
    ...(share ? [shareLine, share, ""] : []),
    "The GlamRepairs Team",
  ].join("\n");

  const { data, error } = await config.resend.emails.send({
    from: config.from,
    to: [toEmail],
    replyTo: await clientReplyTo(),
    subject,
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.6; color: #2b2b2b; max-width: 520px;">
        <p style="margin: 0 0 14px; font-size: 16px;">Hi ${escapeHtml(first)}, your report is ready${author ? `. ${escapeHtml(author)} wrote it from your photographs and answers` : ""}.</p>
        <p style="margin: 0 0 18px;">
          <a href="${escapeHtml(url)}" style="display: inline-block; background: #662d91; color: #ffffff; text-decoration: none; padding: 13px 26px; border-radius: 999px; font-weight: 600;">Read your report</a>
        </p>
        <p style="margin: 0 0 14px; color: #4a4a4a;">Start with the morning and night routine exactly as written. If anything stings or irritates, stop and reply to this email.</p>
        ${share ? `<p style="margin: 18px 0 0; padding-top: 14px; border-top: 1px solid #e6dcef; color: #4a4a4a;">${escapeHtml(shareLine)} <a href="${escapeHtml(share)}" style="color: #662d91;">send a free Skin Starter</a>.</p>` : ""}
        <p style="margin: 20px 0 0; color: #4a4a4a;">The GlamRepairs Team</p>
      </div>
    `,
    text,
  });

  if (error) {
    console.error("[sendStudioReportEmail]", error);
    return { ok: false, message: error.message };
  }

  return { ok: true, resendId: data?.id ?? null, subject, text };
}
