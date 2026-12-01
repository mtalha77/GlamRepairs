import { redirect } from "next/navigation";

/**
 * The first return path (31 October 2026). Handover 76 split it into
 * /payment/success and /payment/cancel; this forwards anything that still
 * arrives here, query intact. It decides nothing itself.
 */
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PaymentReturnPage({ searchParams }: Props) {
  const params = new URLSearchParams();
  let cancelled = false;
  for (const [key, value] of Object.entries(await searchParams)) {
    if (key === "cancelled") cancelled = true;
    else if (typeof value === "string") params.set(key, value);
  }
  redirect(`/payment/${cancelled ? "cancel" : "success"}?${params.toString()}`);
}
