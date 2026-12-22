import Link from "next/link";

import OverviewCharts from "@/components/studio/OverviewCharts";
import { getStudioOverviewCounts } from "@/lib/studio/customers";
import { formatStudioDateTime } from "@/lib/studio/formatDate";
import { listStudioLogs } from "@/lib/studio/logs";
import { listReportsDue } from "@/lib/studio/reportsDue";
import { getStudioOverviewCharts } from "@/lib/studio/overview";

type StudioOverviewPageProps = {
  searchParams: Promise<{ month?: string }>;
};

export default async function StudioOverviewPage({
  searchParams,
}: StudioOverviewPageProps) {
  const query = await searchParams;
  const [counts, charts, logs, reportsDue] = await Promise.all([
    getStudioOverviewCounts(),
    getStudioOverviewCharts(query.month),
    listStudioLogs(8),
    listReportsDue(),
  ]);
  const overdue = reportsDue.filter((r) => r.hoursLeft < 0).length;

  const cards = [
    { label: "Customers", value: counts.customers, href: "/studio/customers" },
    { label: "New leads", value: counts.newLeads, href: "/studio/customers" },
    {
      label: "Photos available",
      value: counts.photosAvailable,
      href: "/studio/customers",
    },
    { label: "Team", value: counts.teamSize, href: "/studio/team" },
  ];

  return (
    <div>
      <h1 className="font-serif text-3xl text-brand-primary">Home</h1>
      <p className="mt-2 text-sm text-brand-gray">
        Customers, photos, and team activity in one place.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="rounded-2xl border border-brand-lavender/70 bg-white px-5 py-6 transition-colors hover:border-brand-light"
          >
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-brand-gray">
              {card.label}
            </p>
            <p className="mt-3 font-serif text-4xl text-brand-primary">
              {card.value}
            </p>
          </Link>
        ))}
      </div>
      {/* Handover 87: what is owed, soonest deadline first. Free Skin
          Starter reports are due 48 hours after submission, paid ones 24
          hours after confirmed payment. */}
      <section className="mt-8 rounded-2xl border border-brand-lavender/70 bg-white px-5 py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-xl text-brand-primary">Reports due</h2>
          <p className="text-sm text-brand-gray">
            {reportsDue.length === 0
              ? "Nothing owed right now."
              : `${reportsDue.length} owed${overdue ? `, ${overdue} overdue` : ""}. Paid: 24 hours from payment. Skin Starter: 48 hours from submission.`}
          </p>
        </div>
        {reportsDue.length ? (
          <p className="mt-1 text-xs text-brand-gray">
            Sent a report outside the studio? Set that client to Done and it leaves this list.
          </p>
        ) : null}
        {reportsDue.length ? (
          <ul className="mt-4 divide-y divide-brand-lavender/60">
            {reportsDue.map((r) => (
              <li key={r.leadId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
                <Link href={`/studio/customers/${r.leadId}`} className="min-w-0 text-sm text-brand-ink hover:text-brand-primary">
                  <span className="font-mono text-xs text-brand-gray">{r.ref}</span>{" "}
                  <span className="font-medium">{r.name}</span>{" "}
                  <span className="text-brand-gray">· {r.plan === "free" ? "Skin Starter" : "Skin Transform"}</span>
                </Link>
                <span
                  className={`text-sm ${
                    r.hoursLeft < 0
                      ? "font-medium text-brand-error-strong"
                      : r.hoursLeft < 6
                        ? "font-medium text-brand-primary"
                        : "text-brand-gray"
                  }`}
                >
                  {r.hoursLeft < 0
                    ? `Overdue by ${formatHours(-r.hoursLeft)}`
                    : `Due in ${formatHours(r.hoursLeft)}`}
                  <span className="text-brand-gray"> · {formatStudioDateTime(r.deadline.dueAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      <OverviewCharts
        customerTrend={charts.customerTrend}
        months={charts.months}
        selectedMonth={charts.selectedMonth}
        teamWork={charts.teamWork}
        payment={charts.payment}
        logs={logs}
      />
    </div>
  );
}

function formatHours(h: number): string {
  if (h < 1) return "under an hour";
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"}`;
  const d = Math.floor(h / 24);
  return `${d} days`;
}
