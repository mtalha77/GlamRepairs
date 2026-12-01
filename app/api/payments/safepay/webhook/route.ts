import { handleSafepayWebhook } from "@/lib/payments/webhookHandler";

/**
 * The first webhook path (31 October 2026), kept as an alias so an endpoint
 * registered under it keeps working. Register /api/payments/webhook for
 * anything new. Same handler, same checks.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleSafepayWebhook(request);
}
