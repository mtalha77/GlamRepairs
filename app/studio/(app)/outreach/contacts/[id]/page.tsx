import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { QualifyForm, ReplyClassifier } from "@/components/studio/outreach/Targeting";
import { formatDay } from "@/lib/consultation/format";
import { outreachDb } from "@/lib/outreach/config";
import { loadIcp } from "@/lib/outreach/icp";
import type { FitReason, ReplyClass } from "@/lib/outreach/scoring";
import { loadOutreachContact } from "@/lib/outreach/studio";
import { AUDIENCE_LABEL } from "@/lib/outreach/targeting";
import { requireStudioMember } from "@/lib/studio/member";

export const dynamic = "force-dynamic";

export default async function OutreachContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { member } = await requireStudioMember();
  if (!member) redirect("/studio/login");
  if (!member.isSuperAdmin) redirect("/studio");
  const { id } = await params;
  const data = await loadOutreachContact(id);
  if (!data) notFound();
  const { contact: c, list, suppressed, timeline } = data;
  const q = c as typeof c & {
    audience: "brand" | "practitioner";
    fit_score: number | null;
    fit_reasons: FitReason[] | null;
    disqualified: boolean;
    disqualify_reason: string | null;
    decision_maker: boolean;
    source_url: string;
    second_source_url: string | null;
    email_verified_at: string | null;
    qualified_at: string | null;
    personal_line: string | null;
    custom: { last_name?: string; website?: string; notes?: string } | null;
  };
  const db = outreachDb();
  const [icp, { data: sends }] = await Promise.all([
    loadIcp(q.audience),
    db.from("outreach_sends").select("id").eq("contact_id", c.id),
  ]);
  const sendIds = ((sends ?? []) as { id: string }[]).map((x) => x.id);
  const { data: reply } = sendIds.length
    ? await db.from("outreach_events").select("reply_class").eq("type", "replied").in("send_id", sendIds).order("occurred_at", { ascending: false }).limit(1).maybeSingle()
    : { data: null };
  const state = q.qualified_at
    ? `Qualified at ${q.fit_score}, ${formatDay(q.qualified_at)}`
    : q.disqualified
      ? `Disqualified: ${q.disqualify_reason}`
      : q.fit_score == null
        ? "Not scored yet"
        : `Not qualified (score ${q.fit_score})`;

  return (
    <div className="space-y-6">
      <div>
        <Link href={list ? `/studio/outreach/lists/${list.id}` : "/studio/outreach"} className="text-sm text-brand-gray hover:text-brand-primary">
          {list?.name ?? "Outreach"}
        </Link>
        <h1 className="font-serif text-2xl text-brand-primary">{c.email}</h1>
        <p className="mt-1 text-sm text-brand-gray">
          {[c.first_name, c.role_title, c.company, c.country_code].filter(Boolean).join(" · ") || "No details"} · status {c.status} · address{" "}
          {c.email_status}
        </p>
        <p className={`mt-1 text-sm ${q.qualified_at ? "text-brand-success-strong" : "text-brand-error-strong"}`}>
          {AUDIENCE_LABEL[q.audience]} · {state}
        </p>
        {q.custom?.last_name || q.custom?.website || q.custom?.notes ? (
          <p className="mt-1 text-sm text-brand-gray">
            {[q.custom?.last_name ? `Surname: ${q.custom.last_name}` : null, q.custom?.website ? `Website: ${q.custom.website}` : null, q.custom?.notes ? `Notes: ${q.custom.notes}` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
      </div>
      <section className="space-y-3 rounded-2xl border border-brand-lavender/70 bg-white p-5">
        <h2 className="font-serif text-lg text-brand-primary">Qualify</h2>
        <p className="text-sm text-brand-gray">
          Nothing can be enrolled until this passes: score 60 or more, no disqualifier, a named decision maker, a verified mailbox
          and a second source. Re-scoring a contact that no longer passes stops its sequence.
        </p>
        <QualifyForm
          contactId={c.id}
          icp={icp}
          initial={{
            met: (q.fit_reasons ?? []).filter((r) => r.met).map((r) => r.key),
            decisionMaker: q.decision_maker,
            roleTitle: c.role_title ?? "",
            firstName: c.first_name ?? "",
            sourceUrl: q.source_url,
            secondSourceUrl: q.second_source_url ?? "",
            emailVerified: Boolean(q.email_verified_at),
            personalLine: q.personal_line ?? "",
          }}
        />
      </section>
      <section className="space-y-3 rounded-2xl border border-brand-lavender/70 bg-white p-5">
        <h2 className="font-serif text-lg text-brand-primary">Reply</h2>
        {sendIds.length ? (
          <ReplyClassifier contactId={c.id} current={(reply?.reply_class as ReplyClass | null) ?? null} />
        ) : (
          <p className="text-sm text-brand-gray">Nothing has been sent to this contact yet.</p>
        )}
        {suppressed ? <p className="text-sm text-brand-gray">This address is on the suppression list and will not be emailed again.</p> : null}
      </section>
      <section className="space-y-3 rounded-2xl border border-brand-lavender/70 bg-white p-5">
        <h2 className="font-serif text-lg text-brand-primary">Timeline</h2>
        <ol className="space-y-2 text-sm">
          {timeline.map((t, i) => (
            <li key={`${t.at}-${i}`} className="border-l-2 border-brand-lavender pl-3">
              <span className="text-xs text-brand-gray">{formatDay(t.at)}</span>
              <p className="text-brand-ink">{t.label}</p>
              {t.detail ? <p className="text-xs text-brand-gray">{t.detail}</p> : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
