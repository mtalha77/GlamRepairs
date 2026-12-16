"use server";

import { revalidatePath } from "next/cache";

import type { OutreachResult } from "@/lib/outreach/actions";
import { outreachDb } from "@/lib/outreach/config";
import { WHY_THEM_MAX } from "@/lib/outreach/csv";
import { loadIcp } from "@/lib/outreach/icp";
import { gate, isReplyClass, isUrl, scoreContact, type ReplyClass } from "@/lib/outreach/scoring";
import { suppressAddress } from "@/lib/outreach/suppress";
import { requireStudioMember } from "@/lib/studio/member";

/**
 * Handover 84, studio side: qualify, classify, tune the ICP, approve, and
 * clear a segment pause. Super admin only, checked on every action; the
 * service role skips RLS, so this is the control, not the button.
 */

async function superAdmin() {
  const { user, member } = await requireStudioMember();
  if (!user || !member) return { error: "Not signed in." } as const;
  if (!member.isSuperAdmin) return { error: "Only a super admin can do this." } as const;
  return { userId: user.id } as const;
}

const revalidate = () => revalidatePath("/studio/outreach", "layout");

// ── Part 5 steps 2 to 4: qualify, verify, gate ────────────────────────────

export type QualifyInput = {
  contactId: string;
  met: string[];
  decisionMaker: boolean;
  roleTitle: string;
  firstName: string;
  sourceUrl: string;
  secondSourceUrl: string;
  emailVerified: boolean;
  personalLine: string;
};

export type QualifyOutcome = { score: number; band: string; sendable: boolean; missing: string[] };

export async function qualifyContact(input: QualifyInput): Promise<OutreachResult<QualifyOutcome>> {
  const g = await superAdmin();
  if ("error" in g) return { ok: false, error: g.error as string };
  const db = outreachDb();
  const { data: c } = await db
    .from("outreach_contacts")
    .select("id, email, audience, email_verified_at, qualified_at, status")
    .eq("id", input.contactId)
    .maybeSingle();
  if (!c) return { ok: false, error: "No such contact." };

  const sourceUrl = input.sourceUrl.trim();
  const second = input.secondSourceUrl.trim() || null;
  if (!isUrl(sourceUrl)) return { ok: false, error: "The source URL must be a full link, starting https://." };
  if (second && !isUrl(second)) return { ok: false, error: "The second source must be a full link, starting https://." };
  const personalLine = input.personalLine.trim() || null;
  if (personalLine && personalLine.length > WHY_THEM_MAX) return { ok: false, error: `Keep why them to ${WHY_THEM_MAX} characters, one or two sentences.` };
  if (personalLine?.includes("—")) return { ok: false, error: "No em dashes. Use a comma or a full stop." };

  const icp = await loadIcp(c.audience);
  const allowed = new Set(icp.filter((s) => s.active).map((s) => s.key));
  const score = scoreContact(icp, input.met.filter((k) => allowed.has(k)));
  const verifiedAt = input.emailVerified ? (c.email_verified_at ?? new Date().toISOString()) : null;
  const verdict = gate({ score, decisionMaker: input.decisionMaker, emailVerified: Boolean(verifiedAt), sourceUrl, secondSourceUrl: second });

  // A contact already sent to keeps its qualification only while it still passes.
  const now = new Date().toISOString();
  const { error } = await db
    .from("outreach_contacts")
    .update({
      fit_score: score.score,
      fit_reasons: score.reasons,
      disqualified: score.disqualified,
      disqualify_reason: score.disqualifyReason,
      decision_maker: input.decisionMaker,
      role_title: input.roleTitle.trim().slice(0, 120) || null,
      first_name: input.firstName.trim().split(/\s+/)[0]?.slice(0, 60) || null,
      source_url: sourceUrl,
      second_source_url: second,
      email_verified_at: verifiedAt,
      email_status: verifiedAt ? "valid" : "unknown",
      email_status_set_by: g.userId,
      email_status_set_at: now,
      personal_line: personalLine,
      qualified_at: verdict.sendable ? (c.qualified_at ?? now) : null,
      qualified_by: verdict.sendable ? g.userId : null,
    })
    .eq("id", c.id);
  if (error) return { ok: false, error: error.message };

  // Qualification withdrawn: nothing further goes to them.
  if (!verdict.sendable && c.qualified_at) {
    await db
      .from("outreach_enrolments")
      .update({ status: "exited", exit_reason: `no longer qualified: ${verdict.missing[0] ?? "gate"}`, next_send_at: null })
      .eq("contact_id", c.id)
      .in("status", ["active", "paused"]);
  }

  revalidate();
  const message = verdict.sendable
    ? `Qualified at ${score.score}. Eligible for enrolment.`
    : `Not qualified (${score.score}, ${score.band}). Missing: ${verdict.missing.join("; ")}.`;
  return { ok: true, message, data: { score: score.score, band: score.band, sendable: verdict.sendable, missing: verdict.missing } };
}

// ── Part 3.1: classify every reply ────────────────────────────────────────

/**
 * Records a reply with its class in one click. A reply already stops every
 * sequence (suppression reason "replied"); unsubscribe and hostile add their
 * own reason too, so the record says why.
 */
export async function recordReply(input: { contactId: string; replyClass: ReplyClass; note?: string }): Promise<OutreachResult> {
  const g = await superAdmin();
  if ("error" in g) return { ok: false, error: g.error as string };
  if (!isReplyClass(input.replyClass)) return { ok: false, error: "Choose what the reply said." };
  const db = outreachDb();
  const { data: c } = await db.from("outreach_contacts").select("id, email").eq("id", input.contactId).maybeSingle();
  if (!c) return { ok: false, error: "No such contact." };
  const { data: lastSend } = await db
    .from("outreach_sends")
    .select("id, provider_id")
    .eq("contact_id", c.id)
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!lastSend) return { ok: false, error: "Nothing was sent to this contact, so there is no reply to record." };

  const now = new Date().toISOString();
  const { data: existing } = await db.from("outreach_events").select("id").eq("send_id", lastSend.id).eq("type", "replied").limit(1).maybeSingle();
  const row = { reply_class: input.replyClass, classified_at: now, classified_by: g.userId };
  const { error } = existing
    ? await db.from("outreach_events").update(row).eq("id", existing.id)
    : await db.from("outreach_events").insert({
        send_id: lastSend.id,
        provider_id: lastSend.provider_id,
        type: "replied",
        occurred_at: now,
        payload: { by: g.userId, note: input.note?.slice(0, 300) ?? null },
        ...row,
      });
  if (error) return { ok: false, error: error.message };

  await suppressAddress({ email: c.email, reason: "replied", note: `Reply: ${input.replyClass}`, by: g.userId });
  if (input.replyClass === "unsubscribe") await suppressAddress({ email: c.email, reason: "unsubscribed", note: "Asked to stop, by reply", by: g.userId });
  if (input.replyClass === "hostile") await suppressAddress({ email: c.email, reason: "manual", note: "Hostile reply: review the list it came from", by: g.userId });

  // The stops in Part 3.3 read classes, so check them now rather than at the next send.
  await db.rpc("outreach_guard_check");
  revalidate();
  return { ok: true, message: `Recorded as ${input.replyClass.replace("_", " ")}. No further emails go to this address.` };
}

/** Reclassify an existing reply event, for the review. */
export async function classifyReplyEvent(input: { eventId: string; replyClass: ReplyClass }): Promise<OutreachResult> {
  const g = await superAdmin();
  if ("error" in g) return { ok: false, error: g.error as string };
  if (!isReplyClass(input.replyClass) || !/^[0-9a-f-]{36}$/.test(input.eventId)) return { ok: false, error: "Choose what the reply said." };
  const db = outreachDb();
  const { error } = await db
    .from("outreach_events")
    .update({ reply_class: input.replyClass, classified_at: new Date().toISOString(), classified_by: g.userId })
    .eq("id", input.eventId)
    .eq("type", "replied");
  if (error) return { ok: false, error: error.message };
  await db.rpc("outreach_guard_check");
  revalidate();
  return { ok: true, message: "Classified." };
}

// ── Part 2.1: the ICP, tuned by the weekly review ──────────────────────────

export async function saveIcpSignal(input: { audience: "brand" | "practitioner"; key: string; weight: number; active: boolean }): Promise<OutreachResult> {
  const g = await superAdmin();
  if ("error" in g) return { ok: false, error: g.error as string };
  if (!Number.isInteger(input.weight) || input.weight < 0 || input.weight > 100) return { ok: false, error: "Weight: a whole number from 0 to 100." };
  const { error } = await outreachDb()
    .from("outreach_icp_signals")
    .update({ weight: input.weight, active: input.active, updated_at: new Date().toISOString(), updated_by: g.userId })
    .eq("audience", input.audience)
    .eq("key", input.key)
    .eq("kind", "signal");
  if (error) return { ok: false, error: error.message };
  revalidate();
  return {
    ok: true,
    message: "Saved. New qualifications use it; contacts already scored keep their score until re-qualified.",
  };
}

export async function setDisqualifierActive(input: { audience: "brand" | "practitioner"; key: string; active: boolean }): Promise<OutreachResult> {
  const g = await superAdmin();
  if ("error" in g) return { ok: false, error: g.error as string };
  const { error } = await outreachDb()
    .from("outreach_icp_signals")
    .update({ active: input.active, updated_at: new Date().toISOString(), updated_by: g.userId })
    .eq("audience", input.audience)
    .eq("key", input.key)
    .eq("kind", "disqualifier");
  if (error) return { ok: false, error: error.message };
  revalidate();
  return { ok: true, message: "Saved." };
}

// ── Suppression by domain ─────────────────────────────────────────────────

export async function suppressDomain(input: { domain: string; reason: string }): Promise<OutreachResult> {
  const g = await superAdmin();
  if ("error" in g) return { ok: false, error: g.error as string };
  const domain = input.domain.trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return { ok: false, error: "Enter a domain, like brand.pk." };
  if (["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com"].includes(domain)) {
    return { ok: false, error: `${domain} is a public mail provider. Suppress the address instead.` };
  }
  const reason = input.reason.trim().slice(0, 200);
  if (reason.length < 3) return { ok: false, error: "Say why." };
  const db = outreachDb();
  const { error } = await db.from("outreach_suppressed_domains").upsert({ domain, reason, created_by: g.userId }, { onConflict: "domain" });
  if (error) return { ok: false, error: error.message };
  const { data: hit } = await db.from("outreach_contacts").select("id").like("email", `%@${domain}`);
  const ids = ((hit ?? []) as { id: string }[]).map((x) => x.id);
  if (ids.length) {
    await db
      .from("outreach_enrolments")
      .update({ status: "exited", exit_reason: `domain suppressed: ${reason}`, next_send_at: null })
      .in("contact_id", ids)
      .in("status", ["active", "paused"]);
  }
  revalidate();
  return { ok: true, message: `${domain} will never be emailed.${ids.length ? ` ${ids.length} enrolment(s) stopped.` : ""}` };
}

// ── Part 5 step 7: approval ───────────────────────────────────────────────

export async function approveEnrolments(input: { enrolmentIds: string[] }): Promise<OutreachResult> {
  const g = await superAdmin();
  if ("error" in g) return { ok: false, error: g.error as string };
  const ids = input.enrolmentIds.filter((id) => /^[0-9a-f-]{36}$/.test(id)).slice(0, 200);
  if (!ids.length) return { ok: false, error: "Nothing selected." };
  const { error } = await outreachDb()
    .from("outreach_enrolments")
    .update({ approved_at: new Date().toISOString(), approved_by: g.userId })
    .in("id", ids)
    .is("approved_at", null);
  if (error) return { ok: false, error: error.message };
  revalidate();
  return { ok: true, message: `Approved ${ids.length}. They send from the next hourly run, inside the caps and business hours.` };
}

/**
 * Approval goes automatic only when the measurement exists and holds:
 * no segment paused, and every reply classified. Turning it back on is
 * always allowed.
 */
export async function setRequireApproval(input: { required: boolean }): Promise<OutreachResult> {
  const g = await superAdmin();
  if ("error" in g) return { ok: false, error: g.error as string };
  const db = outreachDb();
  if (!input.required) {
    const [{ data: paused }, { count: unclassified }] = await Promise.all([
      db.from("outreach_segment_pauses").select("audience").eq("paused", true),
      db.from("outreach_events").select("id", { count: "exact", head: true }).eq("type", "replied").is("reply_class", null),
    ]);
    if ((paused ?? []).length) return { ok: false, error: "A segment is paused. Resolve it before approval goes automatic." };
    if (unclassified) return { ok: false, error: `${unclassified} replies are unclassified. Classify them first: no classes, no misdirect rate.` };
  }
  const { error } = await db.from("outreach_settings").update({ require_approval: input.required, updated_at: new Date().toISOString(), updated_by: g.userId }).eq("id", true);
  if (error) return { ok: false, error: error.message };
  revalidate();
  return { ok: true, message: input.required ? "Every new enrolment now waits for approval." : "Approval is automatic while the health metrics hold." };
}

// ── Part 3.3: clearing a segment pause is deliberate ──────────────────────

export async function resumeSegment(input: { audience: "brand" | "practitioner"; note: string }): Promise<OutreachResult> {
  const g = await superAdmin();
  if ("error" in g) return { ok: false, error: g.error as string };
  if (input.note.trim().length < 10) return { ok: false, error: "Say what you read and changed before resuming." };
  const db = outreachDb();
  const { data: p } = await db.from("outreach_segment_pauses").select("reason").eq("audience", input.audience).maybeSingle();
  const { error } = await db
    .from("outreach_segment_pauses")
    .update({
      paused: false,
      resumed_at: new Date().toISOString(),
      reason: `Resumed: ${input.note.trim().slice(0, 300)} (was: ${p?.reason ?? "paused"})`,
      paused_at: null,
      updated_by: g.userId,
      updated_at: new Date().toISOString(),
    })
    .eq("audience", input.audience);
  if (error) return { ok: false, error: error.message };
  revalidate();
  return {
    ok: true,
    message: `Resumed. The ${input.audience} check now counts only sends from this moment, so it cannot fire again until there are enough new sends to judge.`,
  };
}
