import "server-only";

import { outreachDb } from "@/lib/outreach/config";
import { renderStep } from "@/lib/outreach/render";
import { REPLY_CLASSES, targetingRates, type FitReason, type ReplyClass } from "@/lib/outreach/scoring";

/**
 * Handover 84 Parts 3 and 4, studio reads. The targeting health metrics by
 * audience, the replies still waiting for a class, the approval queue and
 * the weekly review. Reply rate alone mixes every kind of reply together;
 * everything here is split by class, because that split is the point.
 */

export type Audience = "brand" | "practitioner";
export const AUDIENCES: Audience[] = ["brand", "practitioner"];
export const AUDIENCE_LABEL: Record<Audience, string> = { brand: "Brands", practitioner: "Experts" };

const DAY = 86_400_000;

type ContactRow = {
  id: string;
  email: string;
  company: string | null;
  role_title: string | null;
  audience: Audience;
  created_at: string;
  fit_score: number | null;
  fit_reasons: FitReason[] | null;
  qualified_at: string | null;
  disqualified: boolean;
};
type SendRow = { id: string; contact_id: string; sent_at: string; bounced_at: string | null; complained_at: string | null };
type EventRow = { id: string; send_id: string; occurred_at: string; reply_class: ReplyClass | null; payload: { note?: string | null } | null };

async function loadAll() {
  const db = outreachDb();
  const [{ data: contacts }, { data: sends }, { data: events }, { data: pauses }, { data: settings }] = await Promise.all([
    db
      .from("outreach_contacts")
      .select("id, email, company, role_title, audience, created_at, fit_score, fit_reasons, qualified_at, disqualified")
      .limit(50_000),
    db.from("outreach_sends").select("id, contact_id, sent_at, bounced_at, complained_at").limit(50_000),
    db.from("outreach_events").select("id, send_id, occurred_at, reply_class, payload").eq("type", "replied").limit(20_000),
    db.from("outreach_segment_pauses").select("audience, paused, reason, paused_at"),
    db
      .from("outreach_settings")
      .select("require_approval, misdirect_pause_pct, positive_pause_pct, min_sample_sends, daily_cap")
      .eq("id", true)
      .single(),
  ]);
  return {
    contacts: (contacts ?? []) as ContactRow[],
    sends: (sends ?? []) as SendRow[],
    replies: (events ?? []) as EventRow[],
    pauses: (pauses ?? []) as { audience: Audience; paused: boolean; reason: string | null; paused_at: string | null }[],
    settings: settings as {
      require_approval: boolean;
      misdirect_pause_pct: number;
      positive_pause_pct: number;
      min_sample_sends: number;
      daily_cap: number;
    } | null,
  };
}

export type Health = {
  audience: Audience;
  sent: number;
  replies: number;
  classified: number;
  byClass: Record<ReplyClass, number>;
  sourced: number;
  qualified: number;
  rejected: number;
  held: number;
  rates: ReturnType<typeof targetingRates>;
  pause: { paused: boolean; reason: string | null; paused_at: string | null } | null;
};

export type UnclassifiedReply = { eventId: string; contactId: string; email: string; company: string | null; at: string; overdue: boolean };

export async function loadTargetingHealth() {
  const { contacts, sends, replies, pauses, settings } = await loadAll();
  const contactById = new Map(contacts.map((c) => [c.id, c]));
  const sendById = new Map(sends.map((s) => [s.id, s]));

  const health: Health[] = AUDIENCES.map((audience) => {
    const aContacts = contacts.filter((c) => c.audience === audience);
    const aSends = sends.filter((s) => contactById.get(s.contact_id)?.audience === audience);
    const aReplies = replies.filter((r) => contactById.get(sendById.get(r.send_id)?.contact_id ?? "")?.audience === audience);
    const byClass = Object.fromEntries(REPLY_CLASSES.map((k) => [k.key, aReplies.filter((r) => r.reply_class === k.key).length])) as Record<ReplyClass, number>;
    const scored = aContacts.filter((c) => c.fit_score != null);
    const qualified = aContacts.filter((c) => c.qualified_at).length;
    return {
      audience,
      sent: aSends.length,
      replies: aReplies.length,
      classified: aReplies.filter((r) => r.reply_class).length,
      byClass,
      sourced: aContacts.length,
      qualified,
      rejected: scored.filter((c) => c.disqualified || (c.fit_score ?? 0) < 40).length,
      held: scored.filter((c) => !c.disqualified && !c.qualified_at && (c.fit_score ?? 0) >= 40).length,
      rates: targetingRates({
        sent: aSends.length,
        bounced: aSends.filter((s) => s.bounced_at).length,
        complained: aSends.filter((s) => s.complained_at).length,
        replies: byClass,
        sourced: aContacts.length,
        qualified,
      }),
      pause: pauses.find((p) => p.audience === audience) ?? null,
    };
  });

  const now = Date.now();
  const unclassified: UnclassifiedReply[] = replies
    .filter((r) => !r.reply_class)
    .map((r) => {
      const c = contactById.get(sendById.get(r.send_id)?.contact_id ?? "");
      return {
        eventId: r.id,
        contactId: c?.id ?? "",
        email: c?.email ?? "unknown",
        company: c?.company ?? null,
        at: r.occurred_at,
        overdue: now - new Date(r.occurred_at).getTime() > DAY,
      };
    })
    .sort((a, b) => a.at.localeCompare(b.at));

  return { health, unclassified, settings };
}

export type ApprovalItem = {
  enrolmentId: string;
  contactId: string;
  email: string;
  company: string | null;
  role_title: string | null;
  audience: Audience;
  fit_score: number | null;
  sequenceName: string;
  subject: string | null;
  preview: string | null;
  problem: string | null;
};

/** Part 5 step 7: enrolments waiting for a person, each with the email it would send first. */
export async function loadApprovalQueue(): Promise<ApprovalItem[]> {
  const db = outreachDb();
  const { data: rows } = await db
    .from("outreach_enrolments")
    .select("id, contact_id, sequence_id, current_step")
    .eq("status", "active")
    .is("approved_at", null)
    .order("created_at")
    .limit(200);
  const enrol = (rows ?? []) as { id: string; contact_id: string; sequence_id: string; current_step: number }[];
  if (!enrol.length) return [];
  const [{ data: contacts }, { data: seqs }, { data: steps }, { data: settings }] = await Promise.all([
    db
      .from("outreach_contacts")
      .select("id, email, first_name, company, role_title, audience, fit_score, personal_line")
      .in("id", enrol.map((e) => e.contact_id)),
    db.from("outreach_sequences").select("id, code, name, audience"),
    db.from("outreach_steps").select("sequence_id, step_no, subject, body_md"),
    db.from("outreach_settings").select("business_address").eq("id", true).single(),
  ]);
  const cById = new Map(
    ((contacts ?? []) as {
      id: string;
      email: string;
      first_name: string | null;
      company: string | null;
      role_title: string | null;
      audience: Audience;
      fit_score: number | null;
      personal_line: string | null;
    }[]).map((c) => [c.id, c]),
  );
  const sById = new Map(((seqs ?? []) as { id: string; code: string; name: string; audience: Audience }[]).map((s) => [s.id, s]));
  return enrol.flatMap((e) => {
    const c = cById.get(e.contact_id);
    const q = sById.get(e.sequence_id);
    if (!c || !q) return [];
    const step = ((steps ?? []) as { sequence_id: string; step_no: number; subject: string; body_md: string }[]).find(
      (s) => s.sequence_id === q.id && s.step_no === e.current_step + 1,
    );
    let subject: string | null = null;
    let preview: string | null = null;
    let problem: string | null = null;
    if (!step) problem = "No step to send";
    else {
      try {
        const r = renderStep({ step, contact: c, sequenceCode: q.code, audience: q.audience, businessAddress: settings?.business_address ?? "" });
        if (r.ok) {
          subject = r.email.subject;
          preview = r.email.text;
        } else problem = r.reason;
      } catch (err) {
        problem = (err as Error).message;
      }
    }
    return [
      {
        enrolmentId: e.id,
        contactId: c.id,
        email: c.email,
        company: c.company,
        role_title: c.role_title,
        audience: c.audience,
        fit_score: c.fit_score,
        sequenceName: q.name,
        subject,
        preview,
        problem,
      },
    ];
  });
}

export type SignalLift = {
  key: string;
  label: string;
  metSent: number;
  metReplied: number;
  metPositive: number;
  unmetSent: number;
  unmetReplied: number;
  unmetPositive: number;
};

/** Part 4: the weekly targeting review, without SQL. */
export async function loadWeeklyReview() {
  const { contacts, sends, replies } = await loadAll();
  const db = outreachDb();
  const weekAgo = new Date(Date.now() - 7 * DAY).toISOString();
  const [{ data: supp }, { data: domains }] = await Promise.all([
    db.from("outreach_suppressions").select("email, reason, note, created_at").gte("created_at", weekAgo).order("created_at", { ascending: false }),
    db.from("outreach_suppressed_domains").select("domain, reason, created_at").gte("created_at", weekAgo).order("created_at", { ascending: false }),
  ]);

  const contactById = new Map(contacts.map((c) => [c.id, c]));
  const sendById = new Map(sends.map((s) => [s.id, s]));
  const replyClassByContact = new Map<string, ReplyClass | null>();
  for (const r of replies) {
    const cid = sendById.get(r.send_id)?.contact_id;
    if (cid) replyClassByContact.set(cid, r.reply_class);
  }
  const sentContacts = new Set(sends.map((s) => s.contact_id));

  const audiences = AUDIENCES.map((audience) => {
    const sent = contacts.filter((c) => c.audience === audience && sentContacts.has(c.id));

    // 2. Every wrong-person reply, with the role title we targeted.
    const wrongPeople = replies
      .filter((r) => r.reply_class === "wrong_person" || r.reply_class === "wrong_company")
      .map((r) => ({ r, c: contactById.get(sendById.get(r.send_id)?.contact_id ?? "") }))
      .filter((x) => x.c?.audience === audience)
      .map((x) => ({
        email: x.c!.email,
        company: x.c!.company,
        role_title: x.c!.role_title,
        reply_class: x.r.reply_class as ReplyClass,
        note: x.r.payload?.note ?? null,
        at: x.r.occurred_at,
      }));

    // 3. Which signal predicted a reply: compare contacts that met it with those that did not.
    const keys = new Map<string, string>();
    for (const c of sent) for (const f of c.fit_reasons ?? []) if (f.kind === "signal") keys.set(f.key, f.label);
    const lifts: SignalLift[] = [...keys].map(([key, label]) => {
      const lift: SignalLift = { key, label, metSent: 0, metReplied: 0, metPositive: 0, unmetSent: 0, unmetReplied: 0, unmetPositive: 0 };
      for (const c of sent) {
        const met = (c.fit_reasons ?? []).some((f) => f.key === key && f.met);
        const cls = replyClassByContact.get(c.id);
        const replied = replyClassByContact.has(c.id);
        const positive = cls === "interested" || cls === "not_now";
        if (met) {
          lift.metSent++;
          if (replied) lift.metReplied++;
          if (positive) lift.metPositive++;
        } else {
          lift.unmetSent++;
          if (replied) lift.unmetReplied++;
          if (positive) lift.unmetPositive++;
        }
      }
      return lift;
    });

    // 4. Qualification yield by week sourced, last six weeks.
    const yieldByWeek = Array.from({ length: 6 }, (_, i) => {
      const end = Date.now() - i * 7 * DAY;
      const start = end - 7 * DAY;
      const cohort = contacts.filter((c) => c.audience === audience && new Date(c.created_at).getTime() > start && new Date(c.created_at).getTime() <= end);
      const q = cohort.filter((c) => c.qualified_at).length;
      return { weekEnding: new Date(end).toISOString(), sourced: cohort.length, qualified: q, pct: cohort.length ? Math.round((q / cohort.length) * 100) : null };
    }).reverse();

    return { audience, wrongPeople, lifts, yieldByWeek };
  });

  return {
    audiences,
    suppressedThisWeek: (supp ?? []) as { email: string; reason: string; note: string | null; created_at: string }[],
    domainsThisWeek: (domains ?? []) as { domain: string; reason: string; created_at: string }[],
  };
}
