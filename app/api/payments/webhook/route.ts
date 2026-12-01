import { handleSafepayWebhook } from "@/lib/payments/webhookHandler";

/**
 * Safepay webhook, Handover 76 Part 5.2. Public: no auth middleware, the
 * HMAC signature is the authentication. See lib/payments/webhookHandler.ts.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleSafepayWebhook(request);
}
