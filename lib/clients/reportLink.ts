import "server-only";

import { checkExpiring, signExpiring, type LinkCheck } from "@/lib/links/expiringLink";
import { getPublicAppUrl } from "@/lib/leads/photoShortLink";
import { buildReportPatient } from "@/lib/studio/report";
import { buildSkinReportPdf } from "@/lib/studio/reportPdf";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { leadDisplayRef } from "@/lib/leads/displayRef";

/**
 * The report, by signed link: Handover 78, "Email 2. The signed link".
 *
 * The report opens in the browser (a PDF attachment on a Pakistani phone is
 * a download, a file manager and a bad reader). The link is signed and
 * expires; there is no public URL for any report. A year, because people
 * come back to their routine months later, and an expired link is a
 * support message.
 */
export const REPORT_LINK_DAYS = 365;

export function reportUrl(reportId: string): string {
  const { e, s } = signExpiring("report", reportId, REPORT_LINK_DAYS * 86_400_000);
  return `${getPublicAppUrl()}/r/${reportId}?e=${e}&s=${s}`;
}

export function checkReportLink(reportId: string, e?: string, s?: string): LinkCheck {
  if (!/^[0-9a-f-]{36}$/.test(reportId)) return "invalid";
  return checkExpiring("report", reportId, e, s);
}

export type SentReport = {
  id: string;
  lead_id: string;
  author_name: string;
  noticed: string;
  morning_routine: string;
  night_routine: string;
  avoid_items: string;
  extra_notes: string | null;
  start_here: string | null;
  timeline: string | null;
  good_signs: string | null;
  warning_signs: string | null;
  sent_at: string | null;
  created_at: string;
};

/** A report that was actually sent. Drafts and deleted leads never open. */
export async function sentReportById(reportId: string) {
  const admin = createAdminSupabaseClient();
  const { data: report } = await admin
    .from("studio_reports")
    .select(
      "id, lead_id, author_name, noticed, morning_routine, night_routine, avoid_items, extra_notes, start_here, timeline, good_signs, warning_signs, sent_at, created_at",
    )
    .eq("id", reportId)
    .not("sent_at", "is", null)
    .maybeSingle();
  if (!report) return null;
  const { data: lead } = await admin
    .from("leads")
    .select("id, session_id, full_name, email, answers, plan_name, selected_plan")
    .eq("id", report.lead_id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!lead) return null;
  return { report: report as SentReport, lead: { ...lead, ref: leadDisplayRef(lead.session_id) } };
}

/** The same PDF the account page offers, built from the stored record. */
export async function buildReportPdfFor(
  lead: { full_name: string | null; email: string | null; answers: unknown; plan_name: string | null; selected_plan: string | null; ref: string | null },
  report: Pick<SentReport, "noticed" | "morning_routine" | "night_routine" | "avoid_items" | "extra_notes" | "start_here" | "timeline" | "good_signs" | "warning_signs" | "created_at" | "author_name">,
): Promise<Buffer> {
  return buildSkinReportPdf({
    noticed: report.noticed,
    morningRoutine: report.morning_routine,
    nightRoutine: report.night_routine,
    avoidItems: report.avoid_items,
    extraNotes: report.extra_notes ?? "",
    startHere: report.start_here ?? "",
    timeline: report.timeline ?? "",
    goodSigns: report.good_signs ?? "",
    warningSigns: report.warning_signs ?? "",
    patient: {
      ...buildReportPatient({
        answers: (lead.answers ?? {}) as Record<string, unknown>,
        fullName: lead.full_name,
        email: lead.email,
        planName: lead.plan_name,
        selectedPlan: lead.selected_plan,
      }),
      reportDate: new Date(report.created_at).toLocaleDateString("en-GB"),
    },
    authorName: report.author_name,
    reportRef: lead.ref ?? undefined,
  });
}
