"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { formInputClassName } from "@/components/ui/fieldStyles";
import type { OutreachResult } from "@/lib/outreach/actions";
import { bandFor, ELIGIBLE_AT, HOLD_AT, REPLY_CLASSES, type ReplyClass } from "@/lib/outreach/scoring";
import {
  approveEnrolments,
  classifyReplyEvent,
  qualifyContact,
  recordReply,
  resumeSegment,
  saveIcpSignal,
  setDisqualifierActive,
  setRequireApproval,
  suppressDomain,
} from "@/lib/outreach/targetingActions";

/** Handover 84, studio controls: qualify, classify, tune, approve, resume. */

const primary = "min-h-11 rounded-xl bg-brand-primary px-4 py-2.5 text-sm text-white disabled:opacity-50";
const ghost = "min-h-10 rounded-lg border border-brand-border-light px-3 py-1.5 text-sm text-brand-ink hover:border-brand-primary disabled:opacity-50";
const label = "flex flex-col gap-1 text-sm";

type Result = OutreachResult<unknown>;

function useAction() {
  const router = useRouter();
  const [result, setResult] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  const run = <T,>(fn: () => Promise<OutreachResult<T>>) =>
    start(async () => {
      const res = await fn();
      setResult(res as Result);
      if (res.ok) router.refresh();
    });
  return { result, pending, run };
}

function Feedback({ result }: { result: Result | null }) {
  if (!result || (result.ok && !result.message)) return null;
  return (
    <p
      role={result.ok ? "status" : "alert"}
      className={`rounded-xl px-4 py-2.5 text-sm ${result.ok ? "bg-brand-success/15 text-brand-success-strong" : "bg-brand-error/10 text-brand-error-strong"}`}
    >
      {result.ok ? result.message : result.error}
    </p>
  );
}

// ── Qualify (Part 5 steps 2 to 4) ─────────────────────────────────────────

export type IcpView = { key: string; kind: "signal" | "disqualifier"; label: string; test: string | null; weight: number; active: boolean };

export function QualifyForm({
  contactId,
  icp,
  initial,
}: {
  contactId: string;
  icp: IcpView[];
  initial: {
    met: string[];
    decisionMaker: boolean;
    roleTitle: string;
    firstName: string;
    sourceUrl: string;
    secondSourceUrl: string;
    emailVerified: boolean;
    personalLine: string;
  };
}) {
  const [v, setV] = useState(initial);
  const { result, pending, run } = useAction();
  const active = icp.filter((s) => s.active);
  const signals = active.filter((s) => s.kind === "signal");
  const disqualifiers = active.filter((s) => s.kind === "disqualifier");
  const score = Math.min(100, signals.filter((s) => v.met.includes(s.key)).reduce((n, s) => n + s.weight, 0));
  const disq = disqualifiers.some((d) => v.met.includes(d.key));
  const band = disq ? "reject" : bandFor(score);
  const toggle = (key: string) => setV((x) => ({ ...x, met: x.met.includes(key) ? x.met.filter((k) => k !== key) : [...x.met, key] }));

  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-brand-ink">Signals (check what you verified)</legend>
        {signals.map((s) => (
          <label key={s.key} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={v.met.includes(s.key)} onChange={() => toggle(s.key)} />
            <span>
              <span className="text-brand-ink">{s.label}</span> <span className="text-brand-gray">+{s.weight}</span>
              {s.test ? <span className="block text-xs text-brand-gray">{s.test}</span> : null}
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-brand-error-strong">Hard disqualifiers (any one rejects)</legend>
        {disqualifiers.map((s) => (
          <label key={s.key} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={v.met.includes(s.key)} onChange={() => toggle(s.key)} />
            <span className="text-brand-ink">{s.label}</span>
          </label>
        ))}
      </fieldset>

      <p className={`rounded-xl px-4 py-2.5 text-sm ${band === "eligible" ? "bg-brand-success/15 text-brand-success-strong" : band === "hold" ? "bg-brand-lavender/40 text-brand-ink" : "bg-brand-error/10 text-brand-error-strong"}`}>
        Score {score}.{" "}
        {disq
          ? "Disqualified: rejected whatever the score."
          : band === "eligible"
            ? `Eligible (${ELIGIBLE_AT} or more), subject to the gates below.`
            : band === "hold"
              ? `Hold for review (${HOLD_AT} to ${ELIGIBLE_AT - 1}). Not sendable.`
              : `Reject (under ${HOLD_AT}).`}
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          <span className="text-brand-gray">First name of the decision maker</span>
          <input value={v.firstName} onChange={(e) => setV({ ...v, firstName: e.target.value })} className={formInputClassName} />
        </label>
        <label className={label}>
          <span className="text-brand-gray">Their role title</span>
          <input value={v.roleTitle} onChange={(e) => setV({ ...v, roleTitle: e.target.value })} placeholder="Founder, Head of Marketing, salon owner" className={formInputClassName} />
        </label>
        <label className={label}>
          <span className="text-brand-gray">Source URL (where you found them)</span>
          <input value={v.sourceUrl} onChange={(e) => setV({ ...v, sourceUrl: e.target.value })} className={formInputClassName} />
        </label>
        <label className={label}>
          <span className="text-brand-gray">Second source confirming the decision maker</span>
          <input value={v.secondSourceUrl} onChange={(e) => setV({ ...v, secondSourceUrl: e.target.value })} placeholder="https://www.linkedin.com/in/..." className={formInputClassName} />
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={v.decisionMaker} onChange={() => setV({ ...v, decisionMaker: !v.decisionMaker })} />
        <span>This address reaches the named decision maker: founder or owner, or Head of Marketing at a larger brand. Never a general inbox or a booking line.</span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={v.emailVerified} onChange={() => setV({ ...v, emailVerified: !v.emailVerified })} />
        <span>The mailbox is verified (a verification tool says deliverable, or they published it themselves).</span>
      </label>
      <label className={label}>
        <span className="text-brand-gray">
          Why them: one or two true sentences, checkable from the source, that could not be sent to anyone else (fills {"{{why_them}}"}, under the greeting)
        </span>
        <textarea
          value={v.personalLine}
          onChange={(e) => setV({ ...v, personalLine: e.target.value })}
          rows={2}
          maxLength={400}
          placeholder="Your vitamin C serum launch last month is exactly the kind of product customers start too strong."
          className={formInputClassName}
        />
      </label>
      <button type="button" className={primary} disabled={pending} onClick={() => run(() => qualifyContact({ contactId, ...v }))}>
        Score and gate
      </button>
      <Feedback result={result} />
    </div>
  );
}

// ── Classify replies (Part 3.1) ───────────────────────────────────────────

const CLASS_TONE: Partial<Record<ReplyClass, string>> = {
  wrong_person: "border-brand-error/40 text-brand-error-strong",
  wrong_company: "border-brand-error/40 text-brand-error-strong",
  hostile: "border-brand-error/40 text-brand-error-strong",
};

export function ReplyClassifier({ contactId, current }: { contactId: string; current: ReplyClass | null }) {
  const [note, setNote] = useState("");
  const { result, pending, run } = useAction();
  return (
    <div className="space-y-2">
      <p className="text-sm text-brand-gray">
        {current ? `Classified as ${current.replace("_", " ")}. Click another to change it.` : "They replied? Record what the reply said. This stops every sequence for them."}
      </p>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional: what they said, in a few words" className={formInputClassName} />
      <div className="flex flex-wrap gap-2">
        {REPLY_CLASSES.map((c) => (
          <button
            key={c.key}
            type="button"
            title={c.hint}
            disabled={pending}
            className={`${ghost} ${CLASS_TONE[c.key] ?? ""} ${current === c.key ? "bg-brand-lavender/40" : ""}`}
            onClick={() => run(() => recordReply({ contactId, replyClass: c.key, note }))}
          >
            {c.label}
          </button>
        ))}
      </div>
      <Feedback result={result} />
    </div>
  );
}

export function ClassifyEventButtons({ eventId }: { eventId: string }) {
  const { result, pending, run } = useAction();
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-1">
        {REPLY_CLASSES.map((c) => (
          <button
            key={c.key}
            type="button"
            title={c.hint}
            disabled={pending}
            className={`rounded-md border border-brand-border-light px-2 py-1 text-xs ${CLASS_TONE[c.key] ?? "text-brand-ink"}`}
            onClick={() => run(() => classifyReplyEvent({ eventId, replyClass: c.key }))}
          >
            {c.label}
          </button>
        ))}
      </div>
      {result && !result.ok ? <Feedback result={result} /> : null}
    </div>
  );
}

// ── The ICP, editable (Part 2.1) ──────────────────────────────────────────

export function IcpEditor({ audience, icp }: { audience: "brand" | "practitioner"; icp: IcpView[] }) {
  const [rows, setRows] = useState(icp);
  const { result, pending, run } = useAction();
  const total = rows.filter((r) => r.kind === "signal" && r.active).reduce((n, r) => n + r.weight, 0);
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.key} className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={r.active}
                onChange={() => {
                  const next = rows.map((x, j) => (j === i ? { ...x, active: !x.active } : x));
                  setRows(next);
                  run(() =>
                    r.kind === "signal"
                      ? saveIcpSignal({ audience, key: r.key, weight: r.weight, active: !r.active })
                      : setDisqualifierActive({ audience, key: r.key, active: !r.active }),
                  );
                }}
              />
              <span className={r.kind === "disqualifier" ? "text-brand-error-strong" : "text-brand-ink"}>{r.label}</span>
            </label>
            {r.kind === "signal" ? (
              <>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={r.weight}
                  onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, weight: Number(e.target.value) } : x)))}
                  className={`${formInputClassName} w-20`}
                  aria-label={`Weight for ${r.label}`}
                />
                <button type="button" className={ghost} disabled={pending} onClick={() => run(() => saveIcpSignal({ audience, key: r.key, weight: r.weight, active: r.active }))}>
                  Save
                </button>
              </>
            ) : (
              <span className="text-xs text-brand-gray">disqualifier</span>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-brand-gray">
        Active signal weights add up to {total}. Eligible needs {ELIGIBLE_AT}. {total < ELIGIBLE_AT ? "Nobody can qualify at these weights." : ""}
      </p>
      <Feedback result={result} />
    </div>
  );
}

// ── Domain suppression ────────────────────────────────────────────────────

export function DomainSuppressForm() {
  const [domain, setDomain] = useState("");
  const [reason, setReason] = useState("");
  const { result, pending, run } = useAction();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className={`${label} min-w-[12rem] flex-1`}>
          <span className="text-brand-gray">Domain</span>
          <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="brand.pk" className={formInputClassName} />
        </label>
        <label className={`${label} min-w-[12rem] flex-1`}>
          <span className="text-brand-gray">Why</span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Asked us not to contact anyone there" className={formInputClassName} />
        </label>
        <button type="button" className={ghost} disabled={pending} onClick={() => run(() => suppressDomain({ domain, reason }))}>
          Never email this domain
        </button>
      </div>
      <Feedback result={result} />
    </div>
  );
}

// ── Approval (Part 5 step 7) ──────────────────────────────────────────────

export function ApproveButton({ enrolmentIds, label: text }: { enrolmentIds: string[]; label: string }) {
  const { result, pending, run } = useAction();
  return (
    <div className="space-y-1">
      <button type="button" className={primary} disabled={pending || !enrolmentIds.length} onClick={() => run(() => approveEnrolments({ enrolmentIds }))}>
        {text}
      </button>
      <Feedback result={result} />
    </div>
  );
}

export function RequireApprovalToggle({ required }: { required: boolean }) {
  const { result, pending, run } = useAction();
  return (
    <div className="space-y-1">
      <button type="button" className={ghost} disabled={pending} onClick={() => run(() => setRequireApproval({ required: !required }))}>
        {required ? "Make approval automatic" : "Require approval again"}
      </button>
      <Feedback result={result} />
    </div>
  );
}

// ── Segment pause (Part 3.3) ──────────────────────────────────────────────

export function ResumeSegmentForm({ audience }: { audience: "brand" | "practitioner" }) {
  const [note, setNote] = useState("");
  const { result, pending, run } = useAction();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className={`${label} min-w-[16rem] flex-1`}>
          <span className="text-brand-gray">What did you read and change? (required)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} className={formInputClassName} />
        </label>
        <button type="button" className={ghost} disabled={pending} onClick={() => run(() => resumeSegment({ audience, note }))}>
          Resume this segment
        </button>
      </div>
      <Feedback result={result} />
    </div>
  );
}
