import type { Metadata } from "next";

import PaymentShell from "@/components/payments/PaymentShell";
import ReportSections from "@/components/report/ReportSections";
import { checkReportLink, sentReportById } from "@/lib/clients/reportLink";
import { BUSINESS } from "@/lib/seo/site";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { giftCodeUrl } from "@/lib/gifts/giftCodes";

/**
 * The client's report, opened from the report email: Handover 78.
 * Signed and expiring, never public, never indexed, no sign-in.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your skin report",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; s?: string }> };

export default async function ReportPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { e, s } = await searchParams;
  const check = checkReportLink(id, e, s);
  if (check !== "ok") {
    return (
      <PaymentShell title={check === "expired" ? "This report link has expired" : "This link is not valid"}>
        <p>
          Reply to your report email, or write to{" "}
          <a href={`mailto:${BUSINESS.email}`} className="font-semibold text-brand-primary underline underline-offset-2">
            {BUSINESS.email}
          </a>
          , and we will send you a new link.
        </p>
      </PaymentShell>
    );
  }
  const found = await sentReportById(id);
  if (!found) {
    return (
      <PaymentShell title="We could not find this report">
        <p>Write to {BUSINESS.email} and we will sort it out.</p>
      </PaymentShell>
    );
  }
  const { report, lead } = found;
  const first = lead.full_name?.trim().split(/\s+/)[0];

  // HANDOVER-20 Part 2: the gift code, moved here from the email so the
  // email keeps one action. Only a live, unspent code issued on this lead.
  const { data: codes } = await createAdminSupabaseClient()
    .from("gift_codes")
    .select("code, expires_at, uses_count, max_uses")
    .eq("issued_to_lead", lead.id)
    .eq("active", true)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(3);
  const gift = (codes ?? []).find((c) => Number(c.uses_count ?? 0) < Number(c.max_uses ?? 1)) ?? null;

  return (
    <main className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
      <p className="text-sm text-brand-gray">{lead.ref ? `Reference ${lead.ref}` : "Your skin report"}</p>
      <h1 className="mt-1 font-serif text-3xl leading-tight text-brand-primary">
        {first ? `${first}, here is your report` : "Your skin report"}
      </h1>
      <p className="mt-2 text-sm text-brand-gray">
        Written by {report.author_name} on{" "}
        {new Date(report.sent_at ?? report.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.
      </p>
      <a
        href={`/r/${id}/pdf?e=${e}&s=${s}`}
        className="mt-5 inline-flex min-h-11 items-center rounded-full border border-brand-primary px-5 text-sm font-medium text-brand-primary transition-colors hover:bg-brand-primary hover:text-white"
      >
        Save as PDF
      </a>
      <article className="surface-reading mt-4 rounded-3xl border border-brand-gold-edge px-6 py-2 pb-6 sm:px-8">
        <ReportSections report={report} />
      </article>
      {gift ? (
        <section className="mt-6 rounded-2xl bg-brand-cream-card px-5 py-4 text-[0.9375rem] leading-relaxed text-brand-ink">
          <h2 className="font-serif text-lg text-brand-primary">An assessment to give away</h2>
          <p className="mt-1">
            Send this link to someone and their assessment is on us. No charge, no catch. Valid until{" "}
            {new Date(gift.expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.
          </p>
          <p className="mt-2 break-all font-medium text-brand-primary">{giftCodeUrl(gift.code)}</p>
        </section>
      ) : null}
      <p className="mt-8 text-sm text-brand-gray">
        Questions about your routine? Reply to your report email and {report.author_name.split(" ")[0]} will read it.
      </p>
    </main>
  );
}
