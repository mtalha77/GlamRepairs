import "server-only";

import { BUSINESS } from "@/lib/seo/site";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Handover 78: "One sender, one reply-to that a human reads." With two
 * emails per client, every reply matters. Studio → Email settings can set
 * it; otherwise it is the business inbox.
 */
export async function clientReplyTo(): Promise<string> {
  const { data } = await createAdminSupabaseClient().from("email_settings").select("reply_to").eq("id", 1).maybeSingle();
  return data?.reply_to?.trim() || BUSINESS.email;
}
