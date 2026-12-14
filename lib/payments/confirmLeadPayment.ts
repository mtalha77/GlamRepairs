import "server-only";

import { metaConfigured, sendMetaServerEvent } from "@/lib/analytics/metaServer";
import { bookConsultationForLead } from "@/lib/consultation/booking";
import { isResendConfigured } from "@/lib/email/resendClient";
import { sendPlanThankYouEmail } from "@/lib/email/sendPlanThankYouEmail";
import { getPublicAppUrl } from "@/lib/leads/photoShortLink";
import { toMinorUnits, minorUnitExponent } from "@/lib/payments/minorUnits";
import { formatMoney } from "@/lib/pricing/money";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Everything that follows a confirmed payment, in one place:
 *
 *   payment_status -> verified, with the method and reference
 *   the held consultation time becomes a booking (HANDOVER-50 §6)
 *   thank-you / submission email (deferred until payment for paid plans)
 *   the Meta Purchase event, server side, once per lead (Handover 64 §6.4)
 *
 * Safe to call twice: the email and the Purchase go only on the change to
 * verified, and booking a lead that is already booked is a no-op there.
 */
export async function confirmLeadPayment(
  leadId: string,
  opts: {
    actorId: string | null;
    method: "bank_transfer" | "card" | "credit";
    reference?: string | null;
    /** A Safepay sandbox payment: no money moved, so no Purchase event. */
    sandbox?: boolean;
  },
): Promise<{ ok: boolean; booking: string; changed: boolean }> {
  const admin = createAdminSupabaseClient();
  const { data: before } = await admin.from("leads").select("payment_status").eq("id", leadId).maybeSingle();
  if (!before) return { ok: false, booking: "", changed: false };
  const changed = before.payment_status !== "verified";

  const { error } = await admin
    .from("leads")
    .update({
      payment_status: "verified",
      payment_method: opts.method,
      ...(opts.reference ? { payment_reference: opts.reference.slice(0, 120) } : {}),
      ...(changed ? { payment_verified_at: new Date().toISOString(), payment_verified_by: opts.actorId } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", leadId);
  if (error) {
    console.error("[confirmLeadPayment]", error.message);
    return { ok: false, booking: "", changed: false };
  }

  // A failure here never undoes the payment above.
  let booking = "";
  try {
    const outcome = await bookConsultationForLead(leadId, { appBase: getPublicAppUrl(), actorId: opts.actorId });
    booking = outcome.kind === "booked" ? (outcome.linkMissing ? "booked_no_link" : "booked") : outcome.kind;
  } catch (err) {
    console.error("[confirmLeadPayment] booking", (err as Error).message);
    booking = "error";
  }

  if (changed) {
    const { data: paid } = await admin
      .from("leads")
      .select(
        "email, full_name, phone_e164, final_price, currency, is_test, selected_plan, session_id, pricing_region",
      )
      .eq("id", leadId)
      .maybeSingle();

    if (paid && !paid.is_test && isResendConfigured()) {
      const currency = (paid.currency ?? "PKR").toUpperCase();
      let planPrice: string | null = null;
      try {
        const minor = toMinorUnits(Number(paid.final_price ?? 0), currency);
        if (minor > 0) {
          planPrice = formatMoney(
            minor,
            currency,
            minorUnitExponent(currency),
            paid.pricing_region,
          );
        }
      } catch {
        planPrice = null;
      }
      const emailResult = await sendPlanThankYouEmail({
        fullName: paid.full_name,
        email: paid.email,
        planPrice,
        selectedPlan: paid.selected_plan,
        sessionId: paid.session_id,
        showBankDetails: false,
        leadId,
      });
      if (!emailResult.ok) {
        console.error("[confirmLeadPayment] thank-you email", emailResult.message);
      }
    }

    // Paid from credit: the money arrived on an earlier assessment and was
    // reported then, so a second Purchase would count it twice.
    if (metaConfigured() && opts.method !== "credit" && !opts.sandbox) {
      if (paid && !paid.is_test && Number(paid.final_price ?? 0) > 0) {
        await sendMetaServerEvent({
          event: "Purchase",
          eventId: `purchase-${leadId}`,
          email: paid.email,
          phone: paid.phone_e164,
          value: Number(paid.final_price),
          currency: paid.currency ?? "PKR",
          actionSource: "system_generated",
        });
      }
    }
  }

  return { ok: true, booking, changed };
}
