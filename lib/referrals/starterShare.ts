import "server-only";

import { giftCodeUrl } from "@/lib/gifts/giftCodes";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Handover 87 §4 step 2: "send a free Skin Starter to a friend".
 *
 * Every report email carries one link. It is a referral code in gift_codes
 * (kind 'referral', granting the free plan), issued to the client the report
 * is for, so the existing machinery does the rest: /gift/<code> explains it,
 * the funnel applies it from ?gift=, and private.on_gift_code_redeemed
 * records the friend's referred_by_person. Nothing new to keep in sync.
 *
 * One code per client, reused for every later report while it lasts. It
 * expires when the free offer does, and it is never minted while the free
 * plan is closed, so no email promises something the funnel will refuse.
 * Returns null (and the email simply has no referral line) on any failure.
 */

const REFERRAL_USES = 3;

export async function starterShareUrl(leadId: string): Promise<string | null> {
  const supabase = createAdminSupabaseClient();

  const { data: plan } = await supabase
    .from("plan_settings")
    .select("active, available_until")
    .eq("plan_key", "free")
    .maybeSingle();
  if (!plan?.active) return null;
  const until = plan.available_until ? Date.parse(plan.available_until) : null;
  if (until !== null && until <= Date.now()) return null;

  const nowIso = new Date().toISOString();
  const { data: existing } = await supabase
    .from("gift_codes")
    .select("code, uses_count, max_uses")
    .eq("issued_to_lead", leadId)
    .eq("kind", "referral")
    .eq("grants_plan", "free")
    .eq("active", true)
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false })
    .limit(1);
  const live = (existing ?? []).find((c) => Number(c.uses_count ?? 0) < Number(c.max_uses ?? 1));
  if (live) return giftCodeUrl(live.code);

  const { data: lead } = await supabase.from("leads").select("person_key").eq("id", leadId).maybeSingle();
  // A free offer with no end date still gets a bounded code.
  const expiresAt = new Date(until ?? Date.now() + 60 * 86_400_000).toISOString();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data: generated, error: genError } = await supabase.rpc("generate_gift_code");
    if (genError || typeof generated !== "string") {
      console.error("[starterShareUrl] generate", genError?.message);
      return null;
    }
    const { error } = await supabase.from("gift_codes").insert({
      code: generated,
      kind: "referral",
      issued_to_lead: leadId,
      issued_to_person: lead?.person_key ?? null,
      grants_plan: "free",
      discount_pct: 100,
      max_uses: REFERRAL_USES,
      uses_count: 0,
      expires_at: expiresAt,
      active: true,
      batch_label: "starter-referral",
      note: "Report email: send a free Skin Starter to a friend",
    });
    if (!error) return giftCodeUrl(generated);
    if (error.code !== "23505") {
      console.error("[starterShareUrl] insert", error.message);
      return null;
    }
  }
  return null;
}
