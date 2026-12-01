import { handleCreateCheckout } from "@/lib/payments/createHandler";

/**
 * The first checkout path (31 October 2026), kept as an alias for any page
 * still cached with it. Same handler.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleCreateCheckout(request);
}
