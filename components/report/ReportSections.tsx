/**
 * The report body as a reader sees it, shared by the signed report page
 * (/r/[id], Handover 78) and the client account page, so the two can never
 * show different reports.
 */
export type ReportContent = {
  start_here?: string | null;
  noticed?: string | null;
  morning_routine?: string | null;
  night_routine?: string | null;
  avoid_items?: string | null;
  timeline?: string | null;
  good_signs?: string | null;
  warning_signs?: string | null;
  extra_notes?: string | null;
};

function Section({ title, text }: { title: string; text: string | null | undefined }) {
  if (!text?.trim()) return null;
  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-brand-accent">{title}</h3>
      <p className="mt-1.5 whitespace-pre-line text-[0.9375rem] leading-relaxed text-brand-ink">{text}</p>
    </div>
  );
}

export default function ReportSections({ report }: { report: ReportContent }) {
  return (
    <>
      <Section title="Start here" text={report.start_here} />
      <Section title="What we noticed" text={report.noticed} />
      <Section title="Morning routine" text={report.morning_routine} />
      <Section title="Night routine" text={report.night_routine} />
      <Section title="What to avoid" text={report.avoid_items} />
      <Section title="What to expect, week by week" text={report.timeline} />
      <Section title="Good signs" text={report.good_signs} />
      <Section title="Stop and see a doctor if" text={report.warning_signs} />
      <Section title="Extra notes" text={report.extra_notes} />
    </>
  );
}
