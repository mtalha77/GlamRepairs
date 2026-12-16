"use server";

import { revalidatePath } from "next/cache";

import { isResendConfigured } from "@/lib/email/resendClient";
import { sendPlanThankYouEmail } from "@/lib/email/sendPlanThankYouEmail";
import { isGiftedLead } from "@/lib/leads/paymentVisibility";
import { cardEligibility, cardPayUrl } from "@/lib/payments/cardCheckout";
import { minorUnitExponent, toMinorUnits } from "@/lib/payments/minorUnits";
import { formatMoney } from "@/lib/pricing/money";
import { canManageClients, requireStudioMember } from "@/lib/studio/member";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Studio > Customer > "Resend confirmation" (16 December 2026).
 *
 * Sends the client the email their state calls for, exactly as the funnel
 * or the payment would have:
 *   paid, waived, gifted or free   the "assessment submitted" thank-you
 *   payment still due               "one step left", with the signed
 *                                   card-only /pay link, because the client
 *                                   is no longer on the page they would pay on
 *
 * Owner and super admin only, checked here: the service role skips RLS.
 * Refuses test leads, deleted leads, a malformed address, a card link when
 * card payment is not available for this lead, and a second send within
 * ten minutes of the last successful one.
 */

export type ResendResult = { ok: true; message: string } | { ok: false; error: string };

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

const CARD_REASON: Record<string, string> = {
  not_configured: "card payments are switched off",
  not_found: "the lead could not be found",
  already_paid: "it is already paid",
  nothing_to_pay: "nothing is owed",
  currency: "Safepay does not take this client's currency",
  test_lead: "it is a test lead",
};

export async function resendConfirmationEmail(leadId: string): Promise<ResendResult> {
  const { member } = await requireStudioMember();
  if (!canManageClients(member)) return { ok: false, error: "Only the owner or a super admin can resend client emails." };
  if (!/^[0-9a-f-]{36}$/.test(leadId)) return { ok: false, error: "No such customer." };
  if (!isResendConfigured()) return { ok: false, error: "Email is not configured (RESEND_API_KEY)." };

  const db = createAdminSupabaseClient();
  const { data: lead } = await db
    .from("leads")
    .select("id, email, full_name, selected_plan, session_id, payment_status, final_price, currency, pricing_region, is_test, deleted_at")
    .eq("id", leadId)
    .maybeSingle();
  if (!lead || lead.deleted_at) return { ok: false, error: "No such customer." };
  if (lead.is_test) return { ok: false, error: "This is a test lead. Test leads are never emailed." };
  const email = lead.email?.trim() ?? "";
  if (!EMAIL_RE.test(email)) return { ok: false, error: `The address on file ("${email || "none"}") is not a valid email. Correct it first.` };

  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const { count: recent } = await db
    .from("studio_emails")
    .select("id", { count: "exact", head: true })
    .eq("lead_id", leadId)
    .eq("template_key", "plan_thank_you")
    .eq("status", "sent")
    .gte("created_at", since);
  if (recent) return { ok: false, error: "A confirmation went to this client in the last ten minutes. Check Sent emails before sending another." };

  const currency = (lead.currency ?? "PKR").toUpperCase();
  let planPrice: string | null = null;
  try {
    const minor = toMinorUnits(Number(lead.final_price ?? 0), currency);
    if (minor > 0) planPrice = formatMoney(minor, currency, minorUnitExponent(currency), lead.pricing_region);
  } catch {
    planPrice = null;
  }

  const settled = lead.payment_status === "verified" || lead.payment_status === "waived";
  const gifted = isGiftedLead({ paymentStatus: lead.payment_status, finalPrice: lead.final_price });
  const due = !settled && !gifted && lead.selected_plan !== "free" && Number(lead.final_price ?? 0) > 0;

  let payUrl: string | null = null;
  if (due) {
    const card = await cardEligibility(leadId);
    if (!card.ok) {
      return { ok: false, error: `Card payment is not available for this client (${CARD_REASON[card.reason] ?? card.reason}), so the email would have no way to pay. Write to them instead.` };
    }
    payUrl = cardPayUrl(leadId);
  }

  const result = await sendPlanThankYouEmail({
    fullName: lead.full_name,
    email,
    planPrice,
    selectedPlan: lead.selected_plan,
    sessionId: lead.session_id,
    showBankDetails: due,
    payUrl,
    leadId,
  });
  revalidatePath(`/studio/customers/${leadId}`);
  if (!result.ok) return { ok: false, error: `Resend refused it: ${result.message}` };
  return {
    ok: true,
    message: due
      ? `Sent "one step left" with a card payment link to ${email}.`
      : `Sent the "assessment submitted" confirmation to ${email}.`,
  };
}
