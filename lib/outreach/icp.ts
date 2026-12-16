import "server-only";

import { outreachDb } from "@/lib/outreach/config";
import type { IcpSignal } from "@/lib/outreach/scoring";

/** The ICP for one audience, from outreach_icp_signals (Handover 84 Part 2.1). Server only. */
export async function loadIcp(audience: "brand" | "practitioner"): Promise<(IcpSignal & { test: string | null })[]> {
  const { data } = await outreachDb()
    .from("outreach_icp_signals")
    .select("key, kind, label, test, weight, active")
    .eq("audience", audience)
    .order("sort");
  return (data ?? []) as (IcpSignal & { test: string | null })[];
}
