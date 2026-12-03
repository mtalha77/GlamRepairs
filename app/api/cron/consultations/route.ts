import { NextResponse } from "next/server";

import { notifyStudio } from "@/lib/consultation/booking";
import { formatSlot } from "@/lib/consultation/format";
import { deleteBridge, ringCentralConfigured } from "@/lib/consultation/ringcentral";
import { getConsultationSettings } from "@/lib/consultation/slots";
import { runPractitionerNotices } from "@/lib/consultation/practitionerNotices";
import { sendConsultationEmail } from "@/lib/email/sendConsultationEmail";
import { practitionerName } from "@/lib/practitioners/authorship";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Consultation housekeeping — HANDOVER-50 §4.3, §6, §7.3. Hourly.
 *
 *   1. release_expired_holds   abandoned picks go back on the calendar
 *   2. generate_slots          keeps the bookable window full as days pass
 *   3. reminders               ONE, 24 hours before, to each side (Handover 78)
 *   4. bridge deletion         each RingCentral room is deleted the day
 *                              after its call (or on cancellation), so a
 *                              past link can never open a live room again
 *   5. feedback                shelved (Handover 78)
 *   6. practitioner notices    booking, the 24h reminder, and the note
 *                              chase at 2h and 24h (20 October 2026)
 *
 * Called by .github/workflows/consultations.yml, since Vercel cron does not
 * fire on this project (see app/api/cron/gsc/route.ts). Safe to run twice:
 * a reminder is claimed by stamping it before it is sent, so two runs
 * cannot both send it, and generate_slots skips slots that already exist.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const HOUR = 3_600_000;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const hasSecret = Boolean(secret) && request.headers.get("authorization") === `Bearer ${secret}`;
  const isVercelCron = request.headers.get("x-vercel-cron") !== null;
  if (!hasSecret && !isVercelCron) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminSupabaseClient();
  const settings = await getConsultationSettings();
  const errors: string[] = [];

  const released = await supabase.rpc("release_expired_holds");
  if (released.error) errors.push(`release_expired_holds: ${released.error.message}`);

  const generated = await supabase.rpc("generate_slots", { p_days: Math.max(28, settings.horizonDays + 1) });
  if (generated.error) errors.push(`generate_slots: ${generated.error.message}`);

  const now = Date.now();
  const reminders = { sent24h: 0, failed: 0 };

  /*
   * ONE reminder, 24 hours before, by email (Handover 78). The 1 hour
   * reminder is retired, so this one is no longer skipped when the call is
   * under 3 hours away: a late booking still gets it, unless it was booked
   * in the last 2 hours, when the confirmation has only just arrived. It
   * carries the tracked /j/ link (sendConsultationEmail, appointmentId).
   */
  const { data: due24 } = await supabase
    .from("appointments")
    .select("id, lead_id, starts_at, join_url, practitioner_id, client_timezone")
    .eq("status", "scheduled")
    .is("reminder_24h_at", null)
    .gt("starts_at", new Date(now).toISOString())
    .lte("starts_at", new Date(now + 25 * HOUR).toISOString())
    .lt("created_at", new Date(now - 2 * HOUR).toISOString());

  for (const appt of due24 ?? []) {
    // Claim first: only the run whose update matched sends.
    const { data: claimed } = await supabase
      .from("appointments")
      .update({ reminder_24h_at: new Date().toISOString() })
      .eq("id", appt.id)
      .is("reminder_24h_at", null)
      .select("id")
      .maybeSingle();
    if (!claimed) continue;

    const { data: lead } = appt.lead_id
      ? await supabase.from("leads").select("full_name, email, is_test").eq("id", appt.lead_id).maybeSingle()
      : { data: null };
    if (lead?.is_test) continue;

    const sent = await sendConsultationEmail({
      kind: "reminder",
      when: "24h",
      toEmail: lead?.email ?? null,
      name: lead?.full_name ?? null,
      leadId: appt.lead_id,
      clientTimezone: appt.client_timezone,
      startsAt: appt.starts_at,
      joinUrl: appt.join_url,
      appointmentId: appt.id,
      guidelinesMarkdown: settings.guidelinesMarkdown,
      practitionerName: await practitionerName(appt.practitioner_id),
    });
    if (sent.ok) reminders.sent24h++;
    else {
      reminders.failed++;
      // Un-claim so the next run tries again, while it is still in time.
      await supabase.from("appointments").update({ reminder_24h_at: null }).eq("id", appt.id);
      errors.push(`reminder 24h ${appt.id}: ${sent.message}`);
    }

    // Was on the retired 1 hour pass: a day's warning is more useful anyway.
    if (!appt.join_url) {
      await notifyStudio({
        title: "Consultation tomorrow has no video link",
        body: `${lead?.full_name ?? "A client"} is booked for ${formatSlot(appt.starts_at)} and has no link. Create a room or paste a link in Studio → Consultations.`,
        leadId: appt.lead_id,
        href: "/studio/consultations",
      });
    }
  }

  // Feedback requests: shelved (Handover 78). Zero responses ever arrived,
  // and every extra email now counts. Revisit when there is volume.

  // Rooms: the day after the call, or as soon as it is cancelled.
  const bridges = { deleted: 0, failed: 0, skipped: 0 };
  const { data: rooms } = await supabase
    .from("appointments")
    .select("id, provider_ref, status, ends_at")
    .not("provider_ref", "is", null)
    .is("bridge_deleted_at", null)
    .or(`status.eq.cancelled,ends_at.lt.${new Date(now - 24 * HOUR).toISOString()}`)
    .limit(50);
  for (const room of rooms ?? []) {
    if (!ringCentralConfigured()) {
      bridges.skipped++;
      continue;
    }
    if (await deleteBridge(room.provider_ref!)) {
      await supabase.from("appointments").update({ bridge_deleted_at: new Date().toISOString() }).eq("id", room.id);
      bridges.deleted++;
    } else {
      bridges.failed++;
    }
  }
  if (bridges.failed) errors.push(`${bridges.failed} RingCentral rooms could not be deleted; retried next hour.`);
  if (bridges.skipped) errors.push(`${bridges.skipped} rooms are due for deletion but RingCentral is not configured.`);

  const practitioner = await runPractitionerNotices();
  errors.push(...practitioner.errors);

  const body = {
    ok: errors.length === 0,
    released: released.data ?? 0,
    generated: generated.data ?? 0,
    reminders,
    bridges,
    practitioner: { booked: practitioner.booked, reminders: practitioner.reminders, notes: practitioner.notes, escalated: practitioner.escalated },
    errors,
  };
  if (errors.length) console.error("[cron/consultations]", errors.join(" | "));
  return NextResponse.json(body);
}

export const POST = GET;
