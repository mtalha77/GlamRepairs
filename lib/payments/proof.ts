import "server-only";

import { randomUUID } from "node:crypto";

import { toMinorUnits } from "@/lib/payments/minorUnits";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Bank-transfer proof, uploaded on the signed /pay page (Handover 78,
 * 3 December 2026). Replaces "send the screenshot on WhatsApp".
 *
 * One `payments` row per upload, status 'pending', the file in the private
 * `payment-proofs` bucket. Nothing here marks anything paid: a person
 * checks the transfer arrived and presses Verify in the studio, which runs
 * confirmLeadPayment and moves these rows to 'verified'.
 */
export const PROOF_BUCKET = "payment-proofs";
// Vercel refuses request bodies over 4.5 MB, so the real ceiling is 4 MB.
export const PROOF_MAX_BYTES = 4 * 1024 * 1024;
/** Enough for a retake or two; stops a link being used as free storage. */
const MAX_PENDING_PROOFS = 5;

type Kind = { ext: string; mime: string };

/** Decided from the file's bytes, never from its name or claimed type. */
export function sniffProof(bytes: Uint8Array): Kind | null {
  const b = (i: number) => bytes[i];
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length < 12) return null;
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b(0) === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", mime: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (ascii(0, 5) === "%PDF-") return { ext: "pdf", mime: "application/pdf" };
  if (ascii(4, 8) === "ftyp" && ["heic", "heix", "mif1", "msf1", "hevc"].includes(ascii(8, 12))) {
    return { ext: "heic", mime: "image/heic" };
  }
  return null;
}

export type PayableLead = {
  id: string;
  is_test: boolean | null;
  deleted_at: string | null;
  payment_status: string | null;
  final_price: number | string | null;
  currency: string | null;
  session_id: string | null;
  full_name: string | null;
};

export async function leadForPay(leadId: string): Promise<PayableLead | null> {
  const { data } = await createAdminSupabaseClient()
    .from("leads")
    .select("id, is_test, deleted_at, payment_status, final_price, currency, session_id, full_name")
    .eq("id", leadId)
    .maybeSingle();
  return (data as PayableLead | null) ?? null;
}

export type PayState = "not_found" | "paid" | "nothing_to_pay" | "due";

export function payState(lead: PayableLead | null): PayState {
  if (!lead || lead.deleted_at) return "not_found";
  if (lead.payment_status === "verified") return "paid";
  const price = Number(lead.final_price);
  if (lead.payment_status === "waived" || !Number.isFinite(price) || price <= 0) return "nothing_to_pay";
  return "due";
}

export type ProofRow = { id: string; created_at: string; status: string; screenshot_path: string | null };

export async function proofsForLead(leadId: string): Promise<ProofRow[]> {
  const { data } = await createAdminSupabaseClient()
    .from("payments")
    .select("id, created_at, status, screenshot_path")
    .eq("lead_id", leadId)
    .eq("method", "bank_transfer")
    .not("screenshot_path", "is", null)
    .order("created_at", { ascending: false })
    .limit(10);
  return (data as ProofRow[] | null) ?? [];
}

export type UploadResult = { ok: true } | { ok: false; message: string; status: number };

export async function saveProof(leadId: string, file: File): Promise<UploadResult> {
  const lead = await leadForPay(leadId);
  const state = payState(lead);
  if (state === "not_found") return { ok: false, message: "We could not find your assessment.", status: 404 };
  if (state === "paid") return { ok: false, message: "This assessment is already paid. Thank you.", status: 409 };
  if (state === "nothing_to_pay") return { ok: false, message: "There is nothing to pay for this assessment.", status: 409 };

  if (file.size <= 0) return { ok: false, message: "That file is empty.", status: 400 };
  if (file.size > PROOF_MAX_BYTES) return { ok: false, message: "That file is over 4 MB. A screenshot is usually much smaller; try a screenshot instead of a photo.", status: 413 };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffProof(bytes);
  if (!kind) return { ok: false, message: "Please upload a screenshot or photo (JPG, PNG, WEBP, HEIC) or a PDF.", status: 415 };

  const admin = createAdminSupabaseClient();
  const pending = (await proofsForLead(leadId)).filter((p) => p.status === "pending").length;
  if (pending >= MAX_PENDING_PROOFS) {
    return { ok: false, message: "We already have your screenshots and are checking them. Reply to your confirmation email if something is wrong.", status: 429 };
  }

  const currency = (lead!.currency ?? "PKR").toUpperCase();
  let amountMinor: number;
  try {
    amountMinor = toMinorUnits(Number(lead!.final_price), currency);
  } catch {
    return { ok: false, message: "We could not read the amount for this assessment. Reply to your confirmation email.", status: 500 };
  }

  const path = `${leadId}/${randomUUID()}.${kind.ext}`;
  const { error: upErr } = await admin.storage.from(PROOF_BUCKET).upload(path, bytes, { contentType: kind.mime, upsert: false });
  if (upErr) {
    console.error("[proof] upload", upErr.message);
    return { ok: false, message: "The upload did not go through. Please try again.", status: 500 };
  }
  const { error } = await admin.from("payments").insert({
    lead_id: leadId,
    amount_minor: amountMinor,
    currency,
    method: "bank_transfer",
    provider: "upload",
    screenshot_path: path,
    status: "pending",
    received_at: new Date().toISOString(),
    is_test: Boolean(lead!.is_test),
  });
  if (error) {
    console.error("[proof] insert", error.message);
    await admin.storage.from(PROOF_BUCKET).remove([path]);
    return { ok: false, message: "The upload did not go through. Please try again.", status: 500 };
  }
  return { ok: true };
}

/** A short-lived view link, for studio members who can verify payments. */
export async function proofViewUrl(path: string): Promise<string | null> {
  const { data } = await createAdminSupabaseClient().storage.from(PROOF_BUCKET).createSignedUrl(path, 120);
  return data?.signedUrl ?? null;
}

/** Studio verified the transfer: its uploaded proofs become the evidence. */
export async function markProofsVerified(leadId: string, verifiedBy: string) {
  const { error } = await createAdminSupabaseClient()
    .from("payments")
    .update({ status: "verified", verified_by: verifiedBy, verified_at: new Date().toISOString() })
    .eq("lead_id", leadId)
    .eq("method", "bank_transfer")
    .eq("status", "pending")
    .not("screenshot_path", "is", null);
  if (error) console.error("[proof] verify", error.message);
}
