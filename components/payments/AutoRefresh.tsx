"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Re-asks the server every few seconds while a payment is being confirmed. */
export default function AutoRefresh({ seconds = 4, max = 30 }: { seconds?: number; max?: number }) {
  const router = useRouter();
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      if (n > max) {
        clearInterval(id);
        setTimedOut(true);
      } else {
        router.refresh();
      }
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds, max]);

  if (!timedOut) return null;
  return (
    <p className="mt-4 text-sm text-brand-gray">
      Still confirming.{" "}
      <button type="button" className="text-brand-primary underline" onClick={() => router.refresh()}>
        Check again
      </button>
      {" "}or open{" "}
      <a href="/onboarding/complete" className="text-brand-primary underline">
        your thank-you page
      </a>
      .
    </p>
  );
}
