import { NextResponse } from "next/server";

import { isResendConfigured } from "@/lib/email/resendClient";
import { sendPlanThankYouEmail } from "@/lib/email/sendPlanThankYouEmail";
import { insertLead } from "@/lib/leads/insertLead";
import {
  getPublicAppUrl,
  toShortPhotoUrls,
} from "@/lib/leads/photoShortLink";
import { getPhotosBucket, uploadAssessmentPhotos, type PhotoScan } from "@/lib/leads/uploadAssessmentPhotos";
import { PHOTO_CHECKS_ANSWER_KEY, type PhotoCheck } from "@/lib/funnel/photoCheck";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { hashIp, recordScan, recordUploadAttempt } from "@/lib/uploads/scans";
import type { LeadSubmitPayload, LeadSubmitResult } from "@/types/lead";
import {
  isGiftedLead,
  showBankDetails as computeShowBankDetails,
} from "@/lib/leads/paymentVisibility";
import { deleteUnreferencedPhotos } from "@/lib/leads/deleteLeadPhotos";
import { extendHoldOnSubmit } from "@/lib/consultation/slots";
import { formatMoney } from "@/lib/pricing/money";
import { cardEligibility } from "@/lib/payments/cardCheckout";
import { resolvePricingRegion } from "@/lib/pricing/regions";
import { logSuppressedEmail } from "@/lib/testPortal/email";
import { getTestSession, scopedSessionId } from "@/lib/testPortal/session";
import { listAcceptedPlanKeys } from "@/lib/plans/planSettings";
import { gaClientIdFromCookie, recordFunnelEvent } from "@/lib/analytics/funnelServer";
import { checkGiftCode } from "@/lib/gifts/issueGiftCode";
import { normaliseGiftCode } from "@/lib/gifts/giftCodes";

function isConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

function validatePayload(body: unknown): body is LeadSubmitPayload {
  if (!body || typeof body !== "object") return false;
  const payload = body as LeadSubmitPayload;
  return typeof payload.sessionId === "string" && payload.sessionId.length > 0;
}

/**
 * HOTFIX-7 §3 — verify the consent gate server-side too. The funnel UI
 * already disables submission until both boxes are ticked
 * (ConsentStep.tsx's canSubmit), but that's only enforced client-side; a
 * direct POST here could skip it entirely. One production lead row has
 * both consent answers null with photos already uploaded — probably a
 * pre-this-check test artefact, but it's exactly the gap this closes:
 * photos are never persisted without both consent answers recorded true.
 */
function hasRecordedConsent(answers: Record<string, unknown> | undefined) {
  return (
    answers?.["onboarding.consentPrivateReview"] === true &&
    answers?.["onboarding.photoMarketingRestriction"] === true
  );
}

function collectPhotoDataUrls(payload: LeadSubmitPayload): string[] {
  const fromList = Array.isArray(payload.photoDataUrls)
    ? payload.photoDataUrls.filter(
        (item): item is string =>
          typeof item === "string" && item.startsWith("data:"),
      )
    : [];

  if (fromList.length > 0) return fromList;

  if (
    typeof payload.selfieDataUrl === "string" &&
    payload.selfieDataUrl.startsWith("data:")
  ) {
    return [payload.selfieDataUrl];
  }

  const answers = payload.answers;
  if (answers && Array.isArray(answers["onboarding.photos"])) {
    return (answers["onboarding.photos"] as unknown[]).filter(
      (item): item is string =>
        typeof item === "string" && item.startsWith("data:"),
    );
  }

  return [];
}

async function uploadRateExceededFor(ipHash: string | null) {
  if (!ipHash) return false;
  const { data, error } = await createAdminSupabaseClient().rpc("upload_rate_exceeded", {
    p_ip_hash: ipHash,
    p_lead: null,
    p_max_files: 60,
    p_max_bytes: 300 * 1024 * 1024,
  });
  if (error) console.error("[api/leads] rate check", error.message);
  return Boolean(data);
}

/** The browser's photo check per submitted photo, in submission order. */
function slotChecks(answers: Record<string, unknown> | undefined): (PhotoCheck | null)[] {
  const photos = answers?.["onboarding.photos"];
  const checks = answers?.[PHOTO_CHECKS_ANSWER_KEY];
  if (!Array.isArray(photos) || !Array.isArray(checks)) return [];
  const out: (PhotoCheck | null)[] = [];
  photos.forEach((p, slot) => {
    if (typeof p === "string" && p.startsWith("data:")) out.push((checks[slot] as PhotoCheck | null) ?? null);
  });
  return out;
}

/**
 * One upload_scans row per photo, now the lead exists, and one
 * upload_attempts row for the rate limit. The perceptual hash and skin
 * ratio come from the browser: they are quality signals, not security
 * controls, so the client supplying them is acceptable.
 */
async function recordPhotoScans(
  leadId: string,
  ipHash: string | null,
  scans: PhotoScan[],
  checks: (PhotoCheck | null)[],
) {
  for (const scan of scans) {
    const check = checks[scan.index];
    await recordScan({
      bucket: getPhotosBucket(),
      path: scan.path,
      declaredMime: scan.declaredMime,
      inspection: scan.inspection,
      leadId,
      removed: !scan.stored,
      phash: check?.phash ?? null,
      skinRatio: check?.skin ?? null,
    });
    await recordUploadAttempt({
      ipHash,
      leadId,
      bucket: getPhotosBucket(),
      bytes: scan.inspection.bytes,
      accepted: scan.stored,
      reason: scan.stored ? null : scan.inspection.failedChecks.join(","),
    });
  }
}

/**
 * Persist funnel lead forever + assessment photos (auto-deleted after 30 days).
 */
export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json<LeadSubmitResult>(
      { ok: false, reason: "validation", message: "Invalid JSON body." },
      { status: 400 },
    );
  }

  if (!validatePayload(body)) {
    return NextResponse.json<LeadSubmitResult>(
      {
        ok: false,
        reason: "validation",
        message: "sessionId is required.",
      },
      { status: 400 },
    );
  }

  /*
   * Handover 63 — a test portal session. Its leads live under their own
   * session-id prefix and carry is_test from the first write; it holds no
   * consultation time and sends no email. Decided here from the signed
   * cookie, never from anything in the body.
   */
  const test = await getTestSession();
  body.sessionId = scopedSessionId(body.sessionId, test);
  if (test) body.giftCode = null;

  // Drop a stale/spent coupon before insert. The browser may still show a
  // localStorage code that was already redeemed — Safepay then charged full
  // price while the UI said Rs 10.
  if (body.giftCode) {
    const code = normaliseGiftCode(body.giftCode);
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      `submit-${body.sessionId.slice(0, 8)}`;
    const gift = await checkGiftCode(code, null, ip);
    body.giftCode = gift.valid ? code : null;
  }

  // Handover 70 §2.4: a submitted assessment names a plan plan_settings has.
  // The plan step gates this in the browser; this is the check that holds.
  {
    const accepted = await listAcceptedPlanKeys();
    if (!body.selectedPlan || (accepted && !accepted.has(body.selectedPlan))) {
      return NextResponse.json<LeadSubmitResult>(
        { ok: false, reason: "validation", message: "Please choose a plan before submitting." },
        { status: 400 },
      );
    }
  }

  const photoDataUrls = collectPhotoDataUrls(body);

  if (photoDataUrls.length > 0 && !hasRecordedConsent(body.answers)) {
    return NextResponse.json<LeadSubmitResult>(
      {
        ok: false,
        reason: "validation",
        message: "Both consent checkboxes must be agreed before photos can be submitted.",
      },
      { status: 400 },
    );
  }

  if (!isConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.info("[api/leads] Payload ready for Supabase", {
        sessionId: body.sessionId,
        fullName: body.fullName,
        email: body.email,
        selectedPlan: body.selectedPlan,
        planName: body.planName,
        photoCount: photoDataUrls.length,
        answerKeys: body.answers ? Object.keys(body.answers) : [],
      });
    }

    if (isResendConfigured()) {
      const emailResult = await sendPlanThankYouEmail({
        fullName: body.fullName,
        email: body.email,
        planName: body.planName,
        planPrice: body.planPrice,
        selectedPlan: body.selectedPlan,
        // HANDOVER-9 §1 — derives the GR-XXXXXX reference for the bank
        // transfer note.
        sessionId: body.sessionId,
      });
      if (!emailResult.ok) {
        console.error(
          "[api/leads] Local lead thank-you email failed:",
          emailResult.message,
        );
      }
    }

    return NextResponse.json<LeadSubmitResult>({
      ok: true,
      leadId: `local_${body.sessionId.slice(0, 8)}`,
      imageUrl: null,
      imageUrls: [],
      // No lead row exists on this path, so there are no trigger results to
      // read. Treated as an ordinary paid lead: showing payment
      // instructions to a developer is harmless, hiding them would mask a
      // regression in the real path.
      payment: { showBankDetails: true, isGifted: false, amountDue: null, cardAvailable: false },
    });
  }

  /*
   * HANDOVER-59 Part 3.2 — flooding the bucket is the cheapest attack there
   * is. Limited per hashed IP, at 60 files an hour rather than the default
   * 20: Pakistani mobile networks put many people behind one address, and a
   * client retrying a six-photo submission must never hit this.
   */
  const ipHash = hashIp(request);
  if (photoDataUrls.length > 0 && (await uploadRateExceededFor(ipHash))) {
    return NextResponse.json<LeadSubmitResult>(
      {
        ok: false,
        reason: "validation",
        message: "Too many photos have been sent from this connection in the last hour. Please try again a little later, or send us the WhatsApp message.",
      },
      { status: 429 },
    );
  }

  const { packId, photoPaths, scans } = await uploadAssessmentPhotos(
    body.sessionId,
    photoDataUrls,
  );

  const appBase = getPublicAppUrl(request);
  const imageUrls =
    packId && photoPaths.length > 0
      ? toShortPhotoUrls(appBase, packId, photoPaths)
      : [];

  const lead = await insertLead({
    ...body,
    imageUrls,
    photoPaths,
    testSession: test?.sid ?? null,
    markTest: body.markTest === true,
  });

  /*
   * HOTFIX-43 §1 — a failed insert is a failure, and its photos go.
   *
   * This used to carry on regardless: the photos were already in Storage,
   * the response said `ok: true`, and the "we've received it" email went
   * out, for a lead that did not exist. The practitioner never saw it, and
   * the photographs sat in the bucket with no row pointing at them, which
   * put them out of reach of both the studio and the 30-day sweep. Every
   * file in the bucket when this was fixed was one of these.
   *
   * The funnel continues to the WhatsApp summary whatever this returns, so
   * the client is not stranded; they are just not told something untrue.
   */
  if (!lead) {
    if (photoPaths.length > 0) {
      const cleanup = await deleteUnreferencedPhotos(photoPaths);
      if (!cleanup.ok) {
        console.error(
          "[api/leads] Lead insert failed AND orphaned photos could not be removed:",
          photoPaths,
          cleanup.message,
        );
      }
    }
    console.error("[api/leads] Lead insert failed for session", body.sessionId);
    return NextResponse.json<LeadSubmitResult>(
      {
        ok: false,
        reason: "unknown",
        message:
          "We could not save your assessment. Please send us the WhatsApp message so we can help.",
      },
      { status: 500 },
    );
  }

  await recordPhotoScans(lead.leadId, ipHash, scans, slotChecks(body.answers));

  // HANDOVER-50 §1 — a consultation time held mid-funnel is re-armed now,
  // so the payment window runs from when the bank details are shown. A
  // no-op when nothing is held; never fails the submission.
  // Handover 81 Part 7: assessment_submit is the consent step completed and
  // the lead saved. Recorded here, on the server, so it cannot be inflated.
  if (!test) {
    await recordFunnelEvent({
      event: "assessment_submit",
      source: "server",
      sessionId: body.sessionId,
      leadId: lead.leadId,
      plan: body.selectedPlan ?? null,
      gaClientId: gaClientIdFromCookie(request.headers.get("cookie")),
    });
  }

  if (!test) {
    await extendHoldOnSubmit(lead.leadId).catch((err) =>
      console.error("[api/leads] extend hold", (err as Error).message),
    );
  }

  const paymentFacts = {
    paymentStatus: lead?.paymentStatus,
    finalPrice: lead?.finalPrice,
  };
  const includeBankDetails = computeShowBankDetails(paymentFacts);
  const gifted = isGiftedLead(paymentFacts);

  // 31 October 2026: card payment through Safepay, when it is configured
  // and this lead's currency is one the merchant account takes.
  // A test lead can only ever reach the Safepay sandbox (cardEligibility).
  const cardAvailable = !gifted ? (await cardEligibility(lead.leadId)).ok : false;

  // Client payment is Safepay card only. No bank-transfer /pay link in email
  // or on the completion screen.
  const paymentDue = !gifted && includeBankDetails && body.selectedPlan !== "free";

  // A code that took part of the price off: the client is told, and
  // emailed, the discounted amount the row now carries, not the list price.
  let amountDue: string | null = null;
  const finalPrice = Number(lead.finalPrice);
  if (!gifted && Number.isFinite(finalPrice) && finalPrice > 0 && body.listPrice && finalPrice < body.listPrice) {
    const region = await resolvePricingRegion(body.pricingRegion);
    amountDue = formatMoney(Math.round(finalPrice * 10 ** region.minorUnits), region.currency, region.minorUnits, region.code);
  }

  // Thank-you email only when nothing is owed (free / gift). Paid plans
  // get it after Safepay confirms payment (confirmLeadPayment).
  if (!paymentDue) {
    if (test) {
      await logSuppressedEmail({
        leadId: lead.leadId,
        toEmail: body.email ?? "",
        subject: `Your ${body.planName ?? "assessment"} plan is confirmed | GlamRepairs`,
        kind: "welcome",
        templateKey: "plan_thank_you",
      });
    } else if (isResendConfigured()) {
      const emailResult = await sendPlanThankYouEmail({
        fullName: body.fullName,
        email: body.email,
        planName: body.planName,
        planPrice: amountDue ?? body.planPrice,
        selectedPlan: body.selectedPlan,
        sessionId: body.sessionId,
        showBankDetails: false,
        international: Boolean(body.pricingRegion && body.pricingRegion !== "PK"),
        payUrl: null,
        leadId: lead.leadId,
      });
      if (!emailResult.ok) {
        console.error(
          "[api/leads] Lead saved but thank-you email failed:",
          emailResult.message,
        );
      }
    }
  }

  return NextResponse.json<LeadSubmitResult>({
    ok: true,
    leadId: lead?.leadId ?? body.sessionId,
    imageUrl: imageUrls[0] ?? null,
    imageUrls,
    payment: {
      showBankDetails: paymentDue,
      isGifted: gifted,
      amountDue,
      cardAvailable,
      payUrl: null,
    },
  });
}
