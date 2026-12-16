import Link from "next/link";
import { redirect } from "next/navigation";

import { ApproveButton, RequireApprovalToggle } from "@/components/studio/outreach/Targeting";
import { loadApprovalQueue, loadTargetingHealth, AUDIENCE_LABEL } from "@/lib/outreach/targeting";
import { requireStudioMember } from "@/lib/studio/member";

export const dynamic = "force-dynamic";

/**
 * Studio > Outreach > Approvals. Handover 84 Part 5 step 7: in week one a
 * person reads the first email each enrolled contact would get, and approves
 * it. Approval goes automatic only once replies are classified and no
 * segment is paused (setRequireApproval refuses otherwise).
 */
export default async function OutreachApprovalsPage() {
  const { member } = await requireStudioMember();
  if (!member) redirect("/studio/login");
  if (!member.isSuperAdmin) redirect("/studio");
  const [items, t] = await Promise.all([loadApprovalQueue(), loadTargetingHealth()]);
  const required = t.settings?.require_approval ?? true;
  const sendable = items.filter((i) => !i.problem).map((i) => i.enrolmentId);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/studio/outreach" className="text-sm text-brand-gray hover:text-brand-primary">
          Outreach
        </Link>
        <h1 className="font-serif text-2xl text-brand-primary">Approvals</h1>
        <p className="mt-2 max-w-3xl text-sm text-brand-gray">
          {required
            ? "A person approves each enrolment before its first email. Read the email as they will see it."
            : "Approval is automatic. Anything still listed was enrolled while approval was required."}{" "}
          Approving sends nothing now: the hourly run sends inside the daily cap ({t.settings?.daily_cap ?? 5}) and business hours.
        </p>
        <div className="mt-3">
          <RequireApprovalToggle required={required} />
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-brand-gray">Nothing waiting.</p>
      ) : (
        <>
          <ApproveButton enrolmentIds={sendable} label={`Approve all ${sendable.length} without problems`} />
          <ul className="space-y-4">
            {items.map((i) => (
              <li key={i.enrolmentId} className="space-y-2 rounded-2xl border border-brand-lavender/70 bg-white p-5">
                <p className="text-sm">
                  <Link href={`/studio/outreach/contacts/${i.contactId}`} className="font-medium text-brand-primary underline underline-offset-2">
                    {i.email}
                  </Link>{" "}
                  <span className="text-brand-gray">
                    {[i.role_title, i.company, AUDIENCE_LABEL[i.audience], i.fit_score != null ? `score ${i.fit_score}` : null, i.sequenceName]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </p>
                {i.problem ? (
                  <p className="text-sm text-brand-error-strong">Will not send: {i.problem}</p>
                ) : (
                  <>
                    <p className="text-sm font-semibold text-brand-ink">{i.subject}</p>
                    <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-brand-lavender/20 p-3 font-sans text-sm text-brand-ink">{i.preview}</pre>
                    <ApproveButton enrolmentIds={[i.enrolmentId]} label="Approve" />
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
