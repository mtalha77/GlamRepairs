import Link from "next/link";
import { redirect } from "next/navigation";

import { IcpEditor } from "@/components/studio/outreach/Targeting";
import { formatDay } from "@/lib/consultation/format";
import { loadIcp } from "@/lib/outreach/icp";
import { AUDIENCE_LABEL, AUDIENCES, loadTargetingHealth, loadWeeklyReview } from "@/lib/outreach/targeting";
import { requireStudioMember } from "@/lib/studio/member";

export const dynamic = "force-dynamic";

const card = "space-y-3 rounded-2xl border border-brand-lavender/70 bg-white p-5";
const h2 = "font-serif text-lg text-brand-primary";
const th = "px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-brand-gray";
const td = "px-2 py-1.5 text-sm text-brand-ink";

const rate = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "–");

/**
 * Studio > Outreach > Weekly review. Handover 84 Part 4: fifteen minutes
 * every Monday. Misdirect by audience, every wrong-person reply with the
 * role we targeted, which ICP signal actually predicted a reply,
 * qualification yield by week, and everything suppressed this week. The
 * ICP weights are edited here, so the review changes them without a deploy.
 */
export default async function OutreachReviewPage() {
  const { member } = await requireStudioMember();
  if (!member) redirect("/studio/login");
  if (!member.isSuperAdmin) redirect("/studio");
  const [review, t, icps] = await Promise.all([loadWeeklyReview(), loadTargetingHealth(), Promise.all(AUDIENCES.map((a) => loadIcp(a)))]);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/studio/outreach" className="text-sm text-brand-gray hover:text-brand-primary">
          Outreach
        </Link>
        <h1 className="font-serif text-2xl text-brand-primary">Weekly targeting review</h1>
        <p className="mt-2 max-w-3xl text-sm text-brand-gray">
          Every Monday until the numbers are stable. Without this review the weights are opinion, not evidence.
        </p>
      </div>

      {review.audiences.map((a, i) => {
        const h = t.health.find((x) => x.audience === a.audience)!;
        return (
          <section key={a.audience} className={card}>
            <h2 className={h2}>{AUDIENCE_LABEL[a.audience]}</h2>

            <p className="text-sm text-brand-ink">
              <strong>1. Misdirect:</strong> {h.rates.misdirect == null ? "no classified replies yet" : `${h.rates.misdirect}%`} ({h.byClass.wrong_person} wrong
              person, {h.byClass.wrong_company} wrong company, of {h.classified} classified).{" "}
              {(h.rates.misdirect ?? 0) > 10 ? "Over 10%: read every reply below." : ""}
            </p>

            <div>
              <p className="text-sm font-semibold text-brand-ink">2. Every wrong-person reply: who did we target, and who should it have been?</p>
              {a.wrongPeople.length ? (
                <ul className="mt-1 space-y-1 text-sm">
                  {a.wrongPeople.map((w) => (
                    <li key={`${w.email}-${w.at}`}>
                      {w.company ?? w.email}: targeted <strong>{w.role_title ?? "no role recorded"}</strong>, {w.reply_class.replace("_", " ")}
                      {w.note ? `, "${w.note}"` : ""}, {formatDay(w.at)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-brand-gray">None.</p>
              )}
            </div>

            <div>
              <p className="text-sm font-semibold text-brand-ink">3. Which signal predicted a reply?</p>
              {a.lifts.length ? (
                <div className="mt-1 overflow-x-auto">
                  <table className="w-full min-w-[34rem]">
                    <thead>
                      <tr>
                        <th className={th}>Signal</th>
                        <th className={th}>Met: replied</th>
                        <th className={th}>Met: positive</th>
                        <th className={th}>Not met: replied</th>
                        <th className={th}>Not met: positive</th>
                      </tr>
                    </thead>
                    <tbody>
                      {a.lifts.map((l) => (
                        <tr key={l.key} className="border-t border-brand-lavender/50">
                          <td className={td}>{l.label}</td>
                          <td className={td}>
                            {rate(l.metReplied, l.metSent)} <span className="text-xs text-brand-gray">of {l.metSent}</span>
                          </td>
                          <td className={td}>{rate(l.metPositive, l.metSent)}</td>
                          <td className={td}>
                            {rate(l.unmetReplied, l.unmetSent)} <span className="text-xs text-brand-gray">of {l.unmetSent}</span>
                          </td>
                          <td className={td}>{rate(l.unmetPositive, l.unmetSent)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-1 text-xs text-brand-gray">
                    A signal that every sent contact met cannot be compared. Small numbers are noise: reweight only once a column has 20 or more.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-brand-gray">Nothing sent yet.</p>
              )}
            </div>

            <div>
              <p className="text-sm font-semibold text-brand-ink">4. Qualification yield by week sourced (healthy 30 to 60%, over 80% means the gate is too loose)</p>
              <ul className="mt-1 flex flex-wrap gap-3 text-sm">
                {a.yieldByWeek.map((w) => (
                  <li key={w.weekEnding} className={(w.pct ?? 0) > 80 ? "text-brand-error-strong" : "text-brand-ink"}>
                    w/e {formatDay(w.weekEnding)}: {w.pct == null ? "none sourced" : `${w.pct}% (${w.qualified}/${w.sourced})`}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-sm font-semibold text-brand-ink">ICP weights for {AUDIENCE_LABEL[a.audience].toLowerCase()}</p>
              <IcpEditor audience={a.audience} icp={icps[i]} />
            </div>
          </section>
        );
      })}

      <section className={card}>
        <h2 className={h2}>5. Suppressed this week</h2>
        {review.suppressedThisWeek.length || review.domainsThisWeek.length ? (
          <ul className="space-y-0.5 text-sm text-brand-ink">
            {review.domainsThisWeek.map((d) => (
              <li key={d.domain}>
                Domain {d.domain}: {d.reason}, {formatDay(d.created_at)}
              </li>
            ))}
            {review.suppressedThisWeek.map((x) => (
              <li key={x.email}>
                {x.email}: {x.reason}
                {x.note ? `, ${x.note}` : ""}, {formatDay(x.created_at)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-brand-gray">Nothing.</p>
        )}
      </section>
    </div>
  );
}
