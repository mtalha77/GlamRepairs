"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * One file field, no login (Handover 78). Posts to /api/payments/proof with
 * the signed pay link it was rendered for, then refreshes the page so it
 * shows "we have your screenshot".
 */
export default function ProofUpload({ leadId, s, label = "Upload payment screenshot" }: { leadId: string; s: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set("l", leadId);
      body.set("s", s);
      body.set("file", file);
      const res = await fetch("/api/payments/proof", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (data.ok) {
        router.refresh();
      } else {
        setError(data.message ?? "The upload did not go through. Please try again.");
      }
    } catch {
      setError("The upload did not go through. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <div>
      <label
        className={`inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-full bg-brand-primary px-6 text-sm font-semibold text-white transition hover:bg-brand-primary-dark ${busy ? "pointer-events-none opacity-60" : ""}`}
      >
        {busy ? "Uploading…" : label}
        <input
          type="file"
          accept="image/*,application/pdf"
          className="sr-only"
          onChange={onChange}
          disabled={busy}
        />
      </label>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-brand-error-strong">
          {error}
        </p>
      ) : null}
    </div>
  );
}
