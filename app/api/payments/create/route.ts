import { handleCreateCheckout } from "@/lib/payments/createHandler";

/**
 * Start a Safepay checkout, Handover 76 Part 5.1. See lib/payments/createHandler.ts.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleCreateCheckout(request);
}
