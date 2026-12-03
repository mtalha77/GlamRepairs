import { NextResponse } from "next/server";

import { verifyCardPayLink } from "@/lib/payments/cardCheckout";
import { saveProof } from "@/lib/payments/proof";

/**
 * Upload a bank-transfer screenshot from the signed /pay page (Handover 78).
 * Authorised by the pay link's signature, the same one the page checked;
 * a bare lead id is never enough. The file type is decided from its bytes.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, message: "The upload did not arrive. Please try again." }, { status: 400 });
  }
  const leadId = String(form.get("l") ?? "");
  const s = String(form.get("s") ?? "");
  const file = form.get("file");
  if (!/^[0-9a-f-]{36}$/.test(leadId) || !verifyCardPayLink(leadId, s)) {
    return NextResponse.json({ ok: false, message: "This payment link is not valid." }, { status: 403 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, message: "Choose a screenshot to upload." }, { status: 400 });
  }
  const result = await saveProof(leadId, file);
  if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
  return NextResponse.json({ ok: true });
}
