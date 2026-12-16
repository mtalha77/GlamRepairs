import { notFound } from "next/navigation";

import ConsultationBanner from "@/components/consultation/ConsultationBanner";
import AssignCustomerForm from "@/components/studio/AssignCustomerForm";
import AnswerList from "@/components/studio/AnswerList";
import ClientNotesCard from "@/components/studio/ClientNotesCard";
import PreviousReportPanel from "@/components/studio/PreviousReportPanel";
import RepeatSubmissionBanner from "@/components/studio/RepeatSubmissionBanner";
import ComposeEmailForm from "@/components/studio/ComposeEmailForm";
import ResendConfirmationButton from "@/components/studio/ResendConfirmationButton";
import CreateReportForm from "@/components/studio/CreateReportForm";
import ReportGuidelines from "@/components/studio/ReportGuidelines";
import CustomerStatusForm from "@/components/studio/CustomerStatusForm";
import ClientTimeline from "@/components/studio/ClientTimeline";
import EmailHistory from "@/components/studio/EmailHistory";
import DeletePhotosButton from "@/components/studio/DeletePhotosButton";
import GiftCodePanel from "@/components/studio/GiftCodePanel";
import LeadDangerZone from "@/components/studio/LeadDangerZone";
import PhotoGallery from "@/components/studio/PhotoGallery";
import ReportHistory from "@/components/studio/ReportHistory";
import ReviewForm from "@/components/studio/ReviewForm";
import ReviewList from "@/components/studio/ReviewList";
import VerifyPaymentButton from "@/components/studio/VerifyPaymentButton";
import CardPaymentPanel from "@/components/studio/CardPaymentPanel";
import CreditPanel from "@/components/studio/CreditPanel";
import { CREDIT_REASONS, formatCredit, loadClientCredit } from "@/lib/credits/credits";
import { getLeadConsultation } from "@/lib/consultation/forLead";
import { formatBookingWhatsAppMessage } from "@/lib/funnel/formatBookingSummary";
import { leadDisplayRef } from "@/lib/leads/displayRef";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getGiftCapacity } from "@/lib/gifts/giftSettings";
import {
  getOutstandingGiftCode,
} from "@/lib/gifts/issueGiftCode";
import { formatCustomerAnswers, summarisePhotoChecks } from "@/lib/studio/answers";
import { CUSTOMER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/studio/constants";
import {
  getRedactedClientNotes,
  getStudioCustomer,
} from "@/lib/studio/customers";
import { visiblePhotoCount } from "@/lib/studio/customerTypes";
import { clientTimeline } from "@/lib/studio/clientTimeline";
import { listCustomerEmails } from "@/lib/studio/emails";
import { formatStudioDateTime } from "@/lib/studio/formatDate";
import { canManageClients, listStudioMembers, requireStudioMember } from "@/lib/studio/member";
import {
  getPersonHistory,
  listSiblingSubmissions,
} from "@/lib/studio/duplicates";
import {
  countReportsByAuthor,
  listCustomerReports,
  listPreviousReportsForPerson,
} from "@/lib/studio/reports";
import {
  listCustomerReviews,
  reviewToReportDefaults,
} from "@/lib/studio/reviews";

/** HANDOVER-50 — what verifying payment did to the client's consultation. */
const BOOKING_NOTICE: Record<string, string> = {
  booked: "Their consultation is booked and the confirmation with the video link has been emailed.",
  booked_no_link:
    "Their consultation is booked, but no video room could be created. Add a link in Studio → Consultations; they have been told it will follow.",
  lost: "Their held consultation time had been taken, so they have been emailed a link to choose again.",
  no_time: "They have not chosen a consultation time, so they have been emailed a link to choose one.",
  already_booked: "Their consultation was already booked.",
  test_lead: "Test lead: no consultation was booked.",
  error: "The consultation could not be booked automatically. Check Studio → Consultations and book it by hand.",
};

type CustomerDetailPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    saved?: string;
    emailed?: string;
    paid?: string;
    booking?: string;
    assigned?: string;
    reported?: string;
    reviewed?: string;
    photos?: string;
    count?: string;
    anonymised?: string;
    gift?: string;
    code?: string;
    sender?: string;
    error?: string;
    message?: string;
  }>;
};

export default async function CustomerDetailPage({
  params,
  searchParams,
}: CustomerDetailPageProps) {
  const { id } = await params;
  const query = await searchParams;
  const [{ user, member }, customer] = await Promise.all([
    requireStudioMember(),
    getStudioCustomer(id),
  ]);

  if (!customer || !member) {
    notFound();
  }

  // 13 November 2026 — the client's credit, for those who hold or spend it.
  const seesCredit = member.isSuperAdmin || member.canVerifyPayment;
  const [credit, priceRow] = seesCredit
    ? await Promise.all([
        loadClientCredit(customer.email),
        createAdminSupabaseClient().from("leads").select("final_price, currency").eq("id", customer.id).maybeSingle(),
      ])
    : [null, null];

  const isOwner = member.role === "owner";
  // Assigning is the owner's and any super admin's (Ayma, the MD).
  const manages = canManageClients(member);
  const canSendReport = member.canSendReport;
  const [answers, emails, reports, reviews, members, reportsWritten] =
    await Promise.all([
      Promise.resolve(formatCustomerAnswers(customer.answers)),
      listCustomerEmails(customer.id),
      listCustomerReports(customer.id),
      listCustomerReviews(customer.id),
      manages ? listStudioMembers() : Promise.resolve([]),
      // Drives whether the writing guidelines start expanded.
      user ? countReportsByAuthor(user.id) : Promise.resolve(0),
    ]);
  // HANDOVER-20 Part 1 — both are no-ops when the lead has no person_key,
  // so this costs nothing for a first-time submission.
  const [
    personHistory,
    siblingSubmissions,
    previousReports,
    outstandingGiftCode,
    giftCapacity,
    consultation,
    timeline,
    referrer,
    chosenName,
  ] = await Promise.all([
    getPersonHistory(customer.personKey),
    listSiblingSubmissions(customer.personKey, customer.id),
    listPreviousReportsForPerson(customer.personKey, customer.id),
    getOutstandingGiftCode(customer.personKey),
    getGiftCapacity(),
    // HANDOVER-50 — shown first on the page; null for plans without a call.
    getLeadConsultation(customer.id),
    // 20 October 2026 — the whole record on one line. The lead was read
    // through RLS above, so this viewer may see this client.
    clientTimeline(customer.id, { includeContactEdits: member.isSuperAdmin }),
    // The practitioner whose own link brought this client, if any.
    customer.referredByPractitionerId
      ? createAdminSupabaseClient()
          .from("practitioner_profiles")
          .select("full_name")
          .eq("id", customer.referredByPractitionerId)
          .maybeSingle()
          .then(({ data }) => data?.full_name ?? null)
      : Promise.resolve(null),
    // The practitioner the client chose in the form, if any.
    customer.preferredPractitionerId
      ? createAdminSupabaseClient()
          .from("practitioner_profiles")
          .select("full_name")
          .eq("id", customer.preferredPractitionerId)
          .maybeSingle()
          .then(({ data }) => data?.full_name ?? null)
      : Promise.resolve(null),
  ]);

  // Only fetched for non-super-admins: the redacted copy comes from the
  // view, and reading it for a super admin would just discard work.
  const practitionerNotes = member.isSuperAdmin
    ? null
    : await getRedactedClientNotes(customer.id);

  const reportDefaults = reviewToReportDefaults(reviews[0] ?? null);
  const whatsappSummary = formatBookingWhatsAppMessage({
    answers: customer.answers,
    fullName: customer.fullName ?? undefined,
    email: customer.email ?? undefined,
    sessionId: customer.sessionId,
    selectedPlan: customer.selectedPlan,
    planName: customer.planName,
    planPrice: customer.planPrice,
  });

  return (
    <div className="space-y-8">
      {consultation ? <ConsultationBanner consultation={consultation} /> : null}
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-brand-accent">
          {customer.source === "manual" ? "Added in Studio" : "Funnel lead"}
        </p>
        <h1 className="mt-1 font-serif text-3xl text-brand-primary">
          {customer.fullName || "Unnamed customer"}
        </h1>
        {/* HANDOVER-9 §1 — the reference this client was told to put in
            their bank transfer note. A transfer arrives as a name and an
            amount, so this is what turns it into a matched payment. */}
        {leadDisplayRef(customer.sessionId) ? (
          <p className="mt-2 inline-block rounded-lg bg-brand-lavender/25 px-2.5 py-1 font-mono text-sm font-semibold text-brand-primary">
            {leadDisplayRef(customer.sessionId)}
          </p>
        ) : null}
        <p className="mt-1 text-sm text-brand-gray">
          {customer.email || "No email"} ·{" "}
          {customer.planName || customer.selectedPlan || "No plan"} ·{" "}
          {CUSTOMER_STATUS_LABELS[customer.status]} ·{" "}
          {PAYMENT_STATUS_LABELS[customer.paymentStatus]}
          {customer.assignedToName ? ` · Assigned to ${customer.assignedToName}` : " · Unassigned"}
          {referrer ? ` · Sent by ${referrer}'s own link` : ""}
          {chosenName ? ` · Chose ${chosenName}` : customer.selectedPlan && customer.selectedPlan !== "free" ? " · No practitioner preference" : ""}
          {" · Added "}
          {formatStudioDateTime(customer.createdAt)}
        </p>
      </div>

      {query.saved ? (
        <p className="rounded-xl bg-brand-success/15 px-4 py-3 text-sm text-brand-success-strong">
          Customer details saved.
        </p>
      ) : null}
      {query.paid ? (
        <p className="rounded-xl bg-brand-success/15 px-4 py-3 text-sm text-brand-success-strong">
          Payment verified.
          {query.booking && BOOKING_NOTICE[query.booking] ? ` ${BOOKING_NOTICE[query.booking]}` : ""}
        </p>
      ) : null}
      {query.assigned ? (
        <p className="rounded-xl bg-brand-success/15 px-4 py-3 text-sm text-brand-success-strong">
          Customer assignment saved.
        </p>
      ) : null}
      {query.reported ? (
        <p className="rounded-xl bg-brand-success/15 px-4 py-3 text-sm text-brand-success-strong">
          PDF report emailed to the customer.
        </p>
      ) : null}
      {query.reviewed ? (
        <p className="rounded-xl bg-brand-success/15 px-4 py-3 text-sm text-brand-success-strong">
          Photo review sent to the owner.
        </p>
      ) : null}
      {query.emailed ? (
        <p className="rounded-xl bg-brand-success/15 px-4 py-3 text-sm text-brand-success-strong">
          Email sent.
        </p>
      ) : null}
      {query.error === "report" ? (
        <p className="rounded-xl bg-brand-error/10 px-4 py-3 text-sm text-brand-error-strong">
          {query.message || "Could not send the PDF report."}
        </p>
      ) : null}
      {query.error === "email" ? (
        <p className="rounded-xl bg-brand-error/10 px-4 py-3 text-sm text-brand-error-strong">
          {query.message || "Could not send email."}
        </p>
      ) : null}
      {query.error === "assign" ? (
        <p className="rounded-xl bg-brand-error/10 px-4 py-3 text-sm text-brand-error-strong">
          Could not assign this customer.
        </p>
      ) : null}
      {query.error === "review" ? (
        <p className="rounded-xl bg-brand-error/10 px-4 py-3 text-sm text-brand-error-strong">
          {query.message || "Could not save the photo review."}
        </p>
      ) : null}
      {query.gift === "issued" ? (
        <p className="rounded-xl border border-brand-primary/30 bg-brand-lavender/20 px-4 py-3 text-sm text-brand-ink">
          Gift code issued: <span className="font-mono">{query.code}</span>
        </p>
      ) : null}
      {query.error === "gift" ? (
        <p className="rounded-xl bg-brand-error/10 px-4 py-3 text-sm text-brand-error-strong">
          {query.message || "Could not issue a gift code."}
        </p>
      ) : null}
      {query.anonymised ? (
        <p className="rounded-xl border border-brand-primary/30 bg-brand-lavender/20 px-4 py-3 text-sm text-brand-ink">
          Personal data erased and photographs deleted. The record is kept for
          accounting.
        </p>
      ) : null}
      {query.error === "archive" || query.error === "anonymise" ? (
        <p className="rounded-xl bg-brand-error/10 px-4 py-3 text-sm text-brand-error-strong">
          {query.message || "Could not complete that action."}
        </p>
      ) : null}
      {query.photos === "deleted" ? (
        <p className="rounded-xl border border-brand-primary/30 bg-brand-lavender/20 px-4 py-3 text-sm text-brand-ink">
          Deleted {query.count ?? "0"} photograph{query.count === "1" ? "" : "s"}.
          The client record, assessment and report are kept.
        </p>
      ) : null}
      {query.error === "photos" || query.error === "forbidden" ? (
        <p className="rounded-xl bg-brand-error/10 px-4 py-3 text-sm text-brand-error-strong">
          {query.message || "Could not delete the photographs."}
        </p>
      ) : null}
      {query.error === "save" ? (
        <p className="rounded-xl bg-brand-error/10 px-4 py-3 text-sm text-brand-error-strong">
          Could not save customer details.
        </p>
      ) : null}

      {/*
        Above everything, including the client's note: whether this person
        has been here before changes how you read the rest of the page.
      */}
      <RepeatSubmissionBanner
        submissionNo={customer.submissionNo}
        duplicateReason={customer.duplicateReason}
        duplicateOf={customer.duplicateOf}
        history={personHistory}
        siblings={siblingSubmissions}
      />

      {/*
        Above the photographs and the questionnaire, deliberately. Super
        admins see the raw text; everyone else gets the redacted version
        from `leads_for_practitioner`, so contact routes never reach a
        practitioner while the clinical detail is preserved.
      */}
      <ClientNotesCard
        notes={
          member.isSuperAdmin
            ? customer.clientNotes
            : practitionerNotes
        }
        redacted={!member.isSuperAdmin}
      />

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <div>
            <h2 className="mb-3 font-serif text-xl text-brand-primary">Photos</h2>
            <PhotoGallery customer={customer} />
            {summarisePhotoChecks(customer.answers).length > 0 ? (
              <ul className="mt-3 space-y-0.5 text-xs text-brand-gray">
                {summarisePhotoChecks(customer.answers).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : null}
            {/*
              HANDOVER-19 — super admin only, and only while there is
              something to delete. A staff practitioner reviewing a case has
              no reason to be able to destroy the evidence they are
              reviewing.
            */}
            {member.isSuperAdmin ? (
              <div className="mt-4">
                <DeletePhotosButton
                  leadId={customer.id}
                  displayRef={leadDisplayRef(customer.sessionId) ?? customer.id}
                  photoCount={visiblePhotoCount(customer)}
                />
              </div>
            ) : null}
          </div>
          <div>
            <h2 className="mb-3 font-serif text-xl text-brand-primary">
              Quiz answers
            </h2>
            <AnswerList answers={answers} whatsappSummary={whatsappSummary} />
          </div>
        </div>
        <div className="space-y-6">
          <div className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
            <h2 className="mb-4 font-serif text-xl text-brand-primary">
              Payment
            </h2>
            <VerifyPaymentButton
              customerId={customer.id}
              paymentStatus={customer.paymentStatus}
              canVerify={member.canVerifyPayment}
            />
            {member.canVerifyPayment ? <CardPaymentPanel leadId={customer.id} /> : null}
          </div>
          {credit ? (
            <div className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
              <h2 className="mb-4 font-serif text-xl text-brand-primary">Credit</h2>
              <CreditPanel
                leadId={customer.id}
                email={customer.email}
                currency={priceRow?.data?.currency ?? null}
                finalPrice={priceRow?.data?.final_price != null ? Number(priceRow.data.final_price) : null}
                balances={credit.balances.map((b) => ({ ...b, label: formatCredit(b.balance, b.currency) }))}
                rows={credit.rows.map((r) => ({
                  id: r.id,
                  label: r.reason === "applied" ? "Paid an assessment" : CREDIT_REASONS[r.reason],
                  amount: `${r.amount > 0 ? "+" : ""}${formatCredit(r.amount, r.currency)}`,
                  when: formatStudioDateTime(r.createdAt),
                  note: r.note,
                }))}
                reasons={CREDIT_REASONS}
                canHold={member.isSuperAdmin}
                canPay={member.canVerifyPayment}
                awaitingPayment={customer.paymentStatus === "pending"}
              />
            </div>
          ) : null}
          <div className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
            <h2 className="mb-4 font-serif text-xl text-brand-primary">Status</h2>
            <CustomerStatusForm
              customerId={customer.id}
              status={customer.status}
              notes={customer.notes ?? ""}
            />
          </div>
          {manages ? (
            <div className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
              <h2 className="mb-4 font-serif text-xl text-brand-primary">
                Assign to team
              </h2>
              <AssignCustomerForm
                customerId={customer.id}
                assignedTo={customer.assignedTo}
                members={members}
              />
            </div>
          ) : null}
        </div>
      </section>

      {isOwner ? (
        <section>
          <h2 className="mb-4 font-serif text-xl text-brand-primary">
            Team reviews
          </h2>
          <ReviewList reviews={reviews} />
        </section>
      ) : (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
            <h2 className="mb-4 font-serif text-xl text-brand-primary">
              Photo review for owner
            </h2>
            <ReviewForm leadId={customer.id} />
          </div>
          <div>
            <h2 className="mb-4 font-serif text-xl text-brand-primary">
              Your reviews
            </h2>
            <ReviewList reviews={reviews} />
          </div>
        </section>
      )}

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
          <h2 className="mb-4 font-serif text-xl text-brand-primary">
            Skin report PDF
          </h2>
          {canSendReport ? (
            <div className="space-y-5">
              {/*
                Above the guidelines and the editor. The moment this is
                useful is the moment before writing.
              */}
              <PreviousReportPanel reports={previousReports} />
              <ReportGuidelines reportsWritten={reportsWritten} />
              <CreateReportForm
                key={reviews[0]?.id ?? "no-review"}
                leadId={customer.id}
                toEmail={customer.email ?? ""}
                clientFullName={customer.fullName}
                photoCount={visiblePhotoCount(customer)}
                defaults={reportDefaults}
              />
            </div>
          ) : (
            <p className="text-sm text-brand-gray">
              You do not have permission to send reports. Ask the owner to
              enable it in Team.
            </p>
          )}
        </div>
        <div>
          <h2 className="mb-4 font-serif text-xl text-brand-primary">
            Sent reports
          </h2>
          <ReportHistory reports={reports} customerId={customer.id} />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
          <h2 className="mb-4 font-serif text-xl text-brand-primary">
            Email customer
          </h2>
          {manages ? (
            <div className="mb-5 border-b border-brand-lavender/60 pb-5">
              <ResendConfirmationButton leadId={customer.id} paymentDue={customer.paymentStatus === "pending"} />
            </div>
          ) : null}
          <ComposeEmailForm
            leadId={customer.id}
            toEmail={customer.email ?? ""}
            customerName={customer.fullName ?? ""}
          />
        </div>
        <div>
          <h2 className="mb-4 font-serif text-xl text-brand-primary">
            Sent emails
          </h2>
          <EmailHistory emails={emails} />
        </div>
      </section>

      <section className="rounded-2xl border border-brand-lavender/70 bg-white p-5">
        <h2 className="mb-4 font-serif text-xl text-brand-primary">History</h2>
        <ClientTimeline events={timeline} />
      </section>

      {member.isSuperAdmin ? (
        <GiftCodePanel
          leadId={customer.id}
          enabled={giftCapacity.enabled}
          paymentVerified={customer.paymentStatus === "verified"}
          existingCode={outstandingGiftCode}
          remainingThisMonth={giftCapacity.remaining}
        />
      ) : null}

      {/*
        Last on the page, deliberately. These are the actions you should
        have to scroll past everything else to reach.
      */}
      <LeadDangerZone
        leadId={customer.id}
        displayRef={leadDisplayRef(customer.sessionId) ?? customer.id}
        canErase={member.isSuperAdmin}
      />
    </div>
  );
}
