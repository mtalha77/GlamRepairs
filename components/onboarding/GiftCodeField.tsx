"use client";

import { useState, useTransition } from "react";

import { formInputClassName } from "@/components/ui/fieldStyles";
import {
  checkGiftCodeAction,
  type GiftFieldResult,
} from "@/lib/gifts/checkCodeAction";
import { useFunnelStore } from "@/lib/funnel/useFunnelStore";

/**
 * "Have a gift code?" on the plan step — HANDOVER-28 §2.1.
 *
 * Collapsed until opened. Once a code is in the store, AppliedGiftSummary
 * (on the plan step) shows the cutoff and amount due — this field hides.
 */

const REASON_COPY: Record<
  GiftFieldResult["reason"],
  { tone: "good" | "bad"; text: string }
> = {
  ok: {
    tone: "good",
    text: "Code applied.",
  },
  empty: {
    tone: "bad",
    text: "Type the code first.",
  },
  not_found: {
    tone: "bad",
    text: "We don't recognise that code. Check the spelling. It's easy to mistake 0 for O.",
  },
  inactive: {
    tone: "bad",
    text: "That code has been switched off. If someone gave it to you recently, ask them to check.",
  },
  expired: {
    tone: "bad",
    text: "That code has passed its date. You can still book at the usual price.",
  },
  already_used: {
    tone: "bad",
    text: "That code has been used as many times as it allows.",
  },
  self_redemption: {
    tone: "bad",
    text: "That's your own gift code, and it's meant for someone else. Send them the link and their assessment is on us.",
  },
  already_gifted: {
    tone: "bad",
    text: "You've already had a gifted assessment. They're one per person. You're very welcome to book at the usual price.",
  },
  plan_unavailable: {
    tone: "bad",
    text: "That code covers a plan we no longer offer. Nothing has gone wrong on your end. Message us and we'll sort out an equivalent.",
  },
  rate_limited: {
    tone: "bad",
    text: "Too many tries. Wait a few minutes, or email us the code and we'll apply it for you.",
  },
  error: {
    tone: "bad",
    text: "We couldn't check that just now. Try again, or carry on and tell us by email.",
  },
};

export default function GiftCodeField() {
  const giftCode = useFunnelStore((state) => state.giftCode);
  const setGiftCode = useFunnelStore((state) => state.setGiftCode);

  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [result, setResult] = useState<GiftFieldResult | null>(null);
  const [pending, startTransition] = useTransition();

  if (giftCode) return null;

  function apply() {
    startTransition(async () => {
      const next = await checkGiftCodeAction(value);
      setResult(next);
      if (next.code) setGiftCode(next.code, next.discountPct);
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 text-sm text-brand-primary underline underline-offset-4 hover:opacity-80"
      >
        Have a gift code?
      </button>
    );
  }

  const copy = result ? REASON_COPY[result.reason] : null;
  const applied = result?.code != null;

  return (
    <div className="mt-4 rounded-2xl border border-brand-border-light/60 bg-white px-4 py-3.5">
      <label
        htmlFor="gift-code-input"
        className="block text-sm text-brand-gray"
      >
        Gift or discount code
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="gift-code-input"
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (result) setResult(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          disabled={applied}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder="GR-XXXXX-XXXXX"
          className={`${formInputClassName} font-mono uppercase disabled:opacity-60`}
        />
        <button
          type="button"
          onClick={apply}
          disabled={pending || applied || value.trim() === ""}
          className="shrink-0 rounded-xl bg-brand-primary px-4 text-sm text-white transition-opacity disabled:opacity-50"
        >
          {pending ? "Checking…" : applied ? "Applied" : "Apply"}
        </button>
      </div>

      {copy && !applied ? (
        <p
          role="status"
          className={`mt-2 text-sm leading-relaxed ${
            copy.tone === "good"
              ? "text-brand-success-strong"
              : "text-brand-error-strong"
          }`}
        >
          {copy.text}
        </p>
      ) : null}
    </div>
  );
}
