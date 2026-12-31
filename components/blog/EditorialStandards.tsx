import Link from "next/link";

import { EDITORIAL_STANDARDS } from "@/lib/seo/editorialStandards";

/** Handover 73 Part 3.1: the same box, from one constant, on every article. */
export default function EditorialStandards() {
  return (
    <aside className="type-small mt-16 rounded-3xl border border-brand-lavender/70 bg-brand-purple-tint p-6 text-brand-gray">
      <p>
        <strong className="font-semibold text-brand-ink">{EDITORIAL_STANDARDS.lead}</strong> {EDITORIAL_STANDARDS.body}
      </p>
      <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
        {EDITORIAL_STANDARDS.links.map((l) => (
          <Link key={l.href} href={l.href} className="font-medium text-brand-primary underline underline-offset-2">
            {l.label} <span aria-hidden>→</span>
          </Link>
        ))}
      </p>
    </aside>
  );
}
