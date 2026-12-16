"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { checkGiftCodeAction } from "@/lib/gifts/checkCodeAction";
import { normaliseGiftCode } from "@/lib/gifts/giftCodes";
import { useFunnelStore } from "@/lib/funnel/useFunnelStore";

/**
 * HANDOVER-20 Part 2 — picks `?gift=CODE` off the URL and puts it in the
 * funnel store, once. Validates so giftDiscountPct is available for the
 * plan-step price breakdown.
 */
export default function GiftCodeCapture() {
  const searchParams = useSearchParams();
  const raw = searchParams.get("gift");
  const setGiftCode = useFunnelStore((state) => state.setGiftCode);

  useEffect(() => {
    if (!raw) return;
    const code = normaliseGiftCode(raw);
    if (!code) return;
    const state = useFunnelStore.getState();
    if (state.giftCode === code && state.giftDiscountPct != null) return;

    let cancelled = false;
    void (async () => {
      const result = await checkGiftCodeAction(code);
      if (cancelled) return;
      if (result.code) {
        setGiftCode(result.code, result.discountPct);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [raw, setGiftCode]);

  return null;
}
