import { NextResponse } from "next/server";

import { checkJoinLink, insideJoinWindow } from "@/lib/consultation/joinLink";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * /j/<appointment>?w=c|p&e&s: record the join, then forward to the video
 * room (Handover 78). The record is the first open per side inside the call
 * window; it never blocks the forward. See lib/consultation/joinLink.ts.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(request.url);
  const message = (r: string) => NextResponse.redirect(new URL(`/consultation-link?r=${r}`, url), 302);

  const side = checkJoinLink(id, url.searchParams.get("w"), url.searchParams.get("e"), url.searchParams.get("s"));
  if (!side) return message("invalid");

  const admin = createAdminSupabaseClient();
  const { data: appt } = await admin
    .from("appointments")
    .select("status, starts_at, ends_at, join_url")
    .eq("id", id)
    .maybeSingle();
  if (!appt) return message("invalid");
  if (appt.status === "cancelled") return message("cancelled");
  if (!appt.join_url || !/^https:\/\//.test(appt.join_url)) return message("no-link");
  if (new Date(appt.ends_at).getTime() + 24 * 3_600_000 < Date.now()) return message("ended");

  if (insideJoinWindow(appt.starts_at, appt.ends_at)) {
    const now = new Date().toISOString();
    const { error } =
      side === "client"
        ? await admin.from("appointments").update({ client_joined_at: now }).eq("id", id).is("client_joined_at", null)
        : await admin.from("appointments").update({ practitioner_joined_at: now }).eq("id", id).is("practitioner_joined_at", null);
    if (error) console.error("[join] stamp", error.message);
  }
  return NextResponse.redirect(appt.join_url, 302);
}
