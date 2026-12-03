import "server-only";

import { sendTemplateEmail } from "@/lib/email/sendTemplateEmail";
import { leadResumeUrl } from "@/lib/funnel/resumeLink";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * The hourly client email job — Talha, 20 October 2026.
 *
 *   abandonment   "Auto email should be sent to the clients for follow ups
 *                 if they have not filled the form." Since Handover 78
 *                 (3 December 2026) that is ONE email, about four hours
 *                 after stopping, with a link that restores their saved
 *                 answers. abandon_queue offers only stage 0 and never a
 *                 client who completed or paid, so no second one follows.
 *   follow-ups    retired (Handover 78). See below.
 *
 * It never reaches back in time: the nudge only goes within 48 hours of
 * stopping (it says "earlier today"). Older items stay visible in Studio.
 */

export type ClientEmailRun = { abandonSent: number; abandonSkipped: number; followupsSent: number; errors: string[] };

export async function runClientEmailJob(): Promise<ClientEmailRun> {
  const admin = createAdminSupabaseClient();
  const run: ClientEmailRun = { abandonSent: 0, abandonSkipped: 0, followupsSent: 0, errors: [] };

  // ── Abandoned assessments ────────────────────────────────────────────
  const { data: queue, error: queueError } = await admin.from("abandon_queue").select("*").limit(25);
  if (queueError) run.errors.push(`abandon_queue: ${queueError.message}`);
  for (const row of queue ?? []) {
    const fresh = row.next_kind === "abandon_1" ? row.hours_idle <= 48 : row.hours_idle <= 14 * 24;
    if (!fresh || !row.email.includes("@")) {
      run.abandonSkipped++;
      continue;
    }
    const sent = await sendTemplateEmail({
      key: row.next_kind,
      leadId: row.lead_id,
      toEmail: row.email,
      fullName: row.full_name,
      vars: { resume_url: leadResumeUrl(row.lead_id) },
    });
    if (!sent.ok) {
      run.errors.push(`${row.next_kind} ${row.lead_id}: ${sent.message}`);
      continue;
    }
    // Logs the email on the client's record and moves them to the next stage.
    const { error } = await admin.rpc("log_abandon_email", {
      p_lead: row.lead_id,
      p_kind: row.next_kind,
      p_to: row.email,
      p_subject: sent.subject,
      p_body: sent.text,
      p_resend_id: sent.resendId,
    });
    if (error) run.errors.push(`log_abandon_email ${row.lead_id}: ${error.message}`);
    else run.abandonSent++;
  }

  // 15 and 30 day follow-up EMAILS: retired by Handover 78 (3 December
  // 2026). Day 15 has nothing to report and day 30 asks for nothing. The
  // client_followups rows still appear in Studio > Follow-ups, where a
  // person can decide to reach out; nothing is sent from here.

  return run;
}
