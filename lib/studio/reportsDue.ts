import "server-only";

import { leadDisplayRef } from "@/lib/leads/displayRef";
import { hoursLeft, reportDeadline, type ReportDeadline } from "@/lib/leads/reportDeadline";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Handover 87 §4: the studio's queue of written reports owed, soonest
 * deadline first. Free Skin Starter reports are due 48 hours after
 * submission, paid ones 24 hours after confirmed payment, so paid work
 * rises to the top on its own without a separate rule.
 *
 * Read with the signed-in member's own client, so row-level security
 * decides who sees which leads, exactly as on the customer list.
 * Submissions older than 30 days are left out: anything that old is not a
 * deadline any more, it is a conversation. A lead marked Done is left out
 * too, for a report delivered outside the studio.
 */

export type ReportDue = {
  leadId: string;
  ref: string;
  name: string;
  plan: string;
  deadline: ReportDeadline;
  /** Whole hours to the deadline; negative once overdue. */
  hoursLeft: number;
};

const WINDOW_DAYS = 30;

// consent_at is not in the generated types yet (database.types.ts predates
// it), so the row is typed here rather than inferred.
type LeadRow = {
  id: string;
  session_id: string | null;
  full_name: string | null;
  selected_plan: string | null;
  payment_status: string | null;
  consent_at: string | null;
  created_at: string;
  payment_verified_at: string | null;
};

export async function listReportsDue(): Promise<ReportDue[]> {
  const supabase = await createServerSupabaseClient();
  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString();

  const { data, error } = await supabase
    .from("leads")
    .select("id, session_id, full_name, selected_plan, payment_status, consent_at, created_at, payment_verified_at")
    .eq("funnel_complete", true)
    .eq("is_test", false)
    .is("deleted_at", null)
    // "Done" is how staff close a lead whose report went out another way
    // (by hand, outside the studio). Without it such a lead stays red here
    // for 30 days and the list stops being trusted.
    .neq("status", "done")
    .gte("created_at", since)
    .or("selected_plan.eq.free,payment_status.in.(verified,waived)");

  if (error) {
    console.error("[listReportsDue]", error.message);
    return [];
  }
  const leads = (data ?? []) as unknown as LeadRow[];
  if (!leads.length) return [];

  const { data: sent, error: sentErr } = await supabase
    .from("studio_reports")
    .select("lead_id")
    .in("lead_id", leads.map((l) => l.id))
    .not("sent_at", "is", null);
  if (sentErr) {
    console.error("[listReportsDue:sent]", sentErr.message);
    return [];
  }
  const done = new Set((sent ?? []).map((r) => r.lead_id));

  const now = Date.now();
  const due: ReportDue[] = [];
  for (const l of leads) {
    if (done.has(l.id)) continue;
    const deadline = reportDeadline({
      selectedPlan: l.selected_plan,
      paymentStatus: l.payment_status,
      consentAt: l.consent_at,
      createdAt: l.created_at,
      paymentVerifiedAt: l.payment_verified_at,
    });
    if (!deadline) continue;
    due.push({
      leadId: l.id,
      ref: leadDisplayRef(l.session_id) ?? "GR-?",
      name: l.full_name?.trim() || "No name",
      plan: l.selected_plan ?? "transform",
      deadline,
      hoursLeft: hoursLeft(deadline.dueAt, now),
    });
  }
  return due.sort((a, b) => a.deadline.dueAt.localeCompare(b.deadline.dueAt));
}
