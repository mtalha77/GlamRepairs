"use client";

import Glass from "@/components/design/Glass";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  FAQ_GROUP_LABEL,
  faqGroupsPresent,
  REVISION_DAYS,
  type FaqGroup,
  type FaqProofData,
  type ResolvedFaq,
} from "@/lib/faq";
import { getWhatsAppChatLink } from "@/lib/funnel/whatsapp";
import { useGlidePill } from "@/lib/motion/useGlidePill";
import { SITE } from "@/lib/seo/site";

/**
 * The FAQ. HANDOVER-13 §4, rebuilt for HANDOVER-61 Part 3.
 *
 * ── Kept from before ─────────────────────────────────────────────────────
 * Every question is always in the DOM, filtered rows only `hidden`, because
 * the FAQPage schema marks all of them up and marking up content that is
 * not on the page is a structured data violation. Deep links (#how-to-pay)
 * still open and scroll to their row. Answers stay plain strings, with
 * `links` naming the substrings to link, so the schema text and the visible
 * text are identical.
 *
 * ── New ──────────────────────────────────────────────────────────────────
 * • Type to search across question, answer and `keywords`. Matches are
 *   wrapped in <mark> as React elements, never as an HTML string, so the
 *   page never parses text a visitor typed; the term is regex-escaped.
 *   "/" focuses the box, Escape clears it.
 * • Native <details>/<summary>, so it works without JavaScript and keyboard
 *   users get the behaviour free. `name` makes them exclusive where the
 *   browser supports it.
 * • An open answer lifts toward the reader (translateZ inside a perspective
 *   container) rather than growing a shadow. No transitions under
 *   prefers-reduced-motion.
 * • Proof blocks under the money answers, from live data passed in by the
 *   page: the fee and what it covers from plans_public, the follow-up
 *   timeline from the same plan. Without that data they are omitted.
 * • A search that finds nothing turns into an invitation to send that exact
 *   question on WhatsApp.
 */

type FilterValue = "all" | FaqGroup;

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function termWords(term: string) {
  return term.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
}

/** Text with each search word wrapped in <mark>. React escapes the rest. */
function highlight(text: string, words: string[]): ReactNode {
  if (!words.length) return text;
  const parts = text.split(new RegExp(`(${words.map(escapeRegExp).join("|")})`, "gi"));
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded-lg bg-brand-lavender/70 px-1 text-brand-ink">
        {part}
      </mark>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

function renderAnswer(faq: ResolvedFaq, words: string[]) {
  if (!faq.links?.length) return highlight(faq.a, words);
  const pattern = faq.links.map((link) => escapeRegExp(link.text)).join("|");
  return faq.a.split(new RegExp(`(${pattern})`, "g")).map((part, index) => {
    const link = faq.links?.find((candidate) => candidate.text === part);
    if (!link) return <Fragment key={index}>{highlight(part, words)}</Fragment>;
    return (
      <Link
        key={index}
        href={link.href}
        className="font-medium text-brand-primary underline decoration-brand-lavender underline-offset-2 hover:decoration-brand-primary"
      >
        {highlight(part, words)}
      </Link>
    );
  });
}

function matches(faq: ResolvedFaq, words: string[]) {
  const haystack = [faq.q, faq.a, ...(faq.keywords ?? [])].join(" ").toLowerCase();
  return words.every((w) => haystack.includes(w));
}

function Receipt({ data }: { data: NonNullable<FaqProofData["receipt"]> }) {
  return (
    <div className="type-small mt-4 max-w-104 rounded-2xl border border-dashed border-brand-lavender bg-white px-6 py-4 text-brand-gray">
      <p className="type-body font-serif font-medium italic text-brand-primary">{data.planLabel}: what the fee covers</p>
      <ul className="mt-2 space-y-1">
        {data.lines.map((line) => (
          <li key={line} className="flex gap-2">
            <span aria-hidden className="text-brand-success">
              ✓
            </span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-baseline justify-between border-t border-dashed border-brand-lavender pt-4 text-brand-ink">
        <span>Total, one payment</span>
        <span className="type-body font-serif font-semibold tabular-nums text-brand-primary">{data.price}</span>
      </p>
    </div>
  );
}

function Timeline({ data }: { data: NonNullable<FaqProofData["timeline"]> }) {
  const steps = [
    { when: "Day 0", what: "Your report arrives" },
    { when: `Up to day ${REVISION_DAYS}`, what: "Not right for you? We revise it at no cost" },
    ...(data.checkIns
      ? [
          { when: "Week 2", what: "We check in on how it is going" },
          { when: "Week 4", what: "We check in again" },
        ]
      : []),
    ...(data.supportDays ? [{ when: `Days 1 to ${data.supportDays}`, what: "WhatsApp your practitioner with questions" }] : []),
  ];
  return (
    <ol className="type-small mt-4 max-w-120 border-l-2 border-brand-lavender pl-6">
      {steps.map((step) => (
        <li key={step.when} className="relative pb-2 last:pb-0">
          <span aria-hidden className="absolute -left-8 top-2 size-2 rounded-full bg-brand-primary ring-2 ring-white" />
          <span className="font-medium text-brand-ink">{step.when}</span>
          <span className="text-brand-gray">: {step.what}</span>
        </li>
      ))}
    </ol>
  );
}

export default function FaqSection({
  faqs,
  proofs,
  heading = "Frequently Asked",
  headingEmphasis = "Questions",
  subheading = "Straight answers to what people ask before they trust us with their skin.",
}: {
  faqs: ResolvedFaq[];
  proofs?: FaqProofData;
  heading?: string;
  headingEmphasis?: string;
  subheading?: string;
}) {
  const groups = useMemo(() => faqGroupsPresent(faqs), [faqs]);
  // Opens on the money questions: the ones that block a purchase.
  const [filter, setFilter] = useState<FilterValue>(() => groups[0] ?? "all");
  const [term, setTerm] = useState("");
  const words = useMemo(() => termWords(term), [term]);
  // The group unmounts while searching, so the key carries that too.
  const { containerRef: pillGroupRef, pillRef } = useGlidePill<HTMLDivElement>(`${filter}:${words.length ? "search" : "browse"}`);
  const searchRef = useRef<HTMLInputElement>(null);
  const rows = useRef(new Map<string, HTMLDetailsElement>());

  const visibleIds = useMemo(() => {
    if (words.length) return new Set(faqs.filter((f) => matches(f, words)).map((f) => f.id));
    return new Set(faqs.filter((f) => filter === "all" || f.group === filter).map((f) => f.id));
  }, [faqs, words, filter]);

  // "/" focuses the search, unless someone is already typing somewhere.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Deep links: read after mount (the server has no hash), and on hashchange.
  useEffect(() => {
    const openFromHash = () => {
      const id = window.location.hash.slice(1);
      const row = rows.current.get(id);
      if (!row) return;
      setTerm("");
      setFilter("all");
      row.open = true;
      requestAnimationFrame(() => row.scrollIntoView({ block: "center" }));
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  // While searching, open the best match so the highlighted answer shows.
  useEffect(() => {
    if (!words.length) return;
    const first = faqs.find((f) => visibleIds.has(f.id));
    const row = first ? rows.current.get(first.id) : null;
    if (row && !row.open) row.open = true;
  }, [words, visibleIds, faqs]);

  if (faqs.length === 0) return null;
  const noMatch = words.length > 0 && visibleIds.size === 0;
  // A. B. C. down whatever is showing, so the letters never skip.
  const letterOf = new Map(faqs.filter((f) => visibleIds.has(f.id)).map((f, i) => [f.id, String.fromCharCode(65 + (i % 26))]));

  return (
    <section className="section-y">
      {/* HANDOVER-61 §3d: a centred, narrow column. The narrowness is most
          of the calm. */}
      <div className="content-wrap max-w-3xl">
        <header className="mb-12 text-center">
          <h2 className="type-heading text-brand-ink">
            {heading} <em className="font-serif font-normal italic text-brand-primary">{headingEmphasis}</em>
          </h2>
          <p className="type-lead mx-auto mt-4 max-w-2xl text-brand-gray">{subheading}</p>
        </header>

        {/* Handover 86 item 9: on a desktop the field rests narrow and opens
            from the right on focus; on a phone it is simply open. */}
        <div className="gr-search group/search relative mx-auto mb-4 max-w-120" data-filled={term ? "" : undefined}>
          <span
            aria-hidden
            className="gr-search__bg border border-brand-lavender/70 bg-white/80 group-focus-within/search:border-brand-accent"
          />
          <span aria-hidden className="gr-search__hint type-small text-brand-gray">
            Search
          </span>
          <label htmlFor="faq-search" className="sr-only">
            Search the questions
          </label>
          <input
            id="faq-search"
            ref={searchRef}
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setTerm("");
                e.currentTarget.blur();
              }
            }}
            placeholder="Search, for example refund, filter, photos"
            autoComplete="off"
            className="gr-search__input type-small relative min-h-12 w-full rounded-full border-0 bg-transparent px-6 pr-12 text-brand-ink placeholder:text-brand-gray focus:outline-none"
          />
          <kbd
            aria-hidden
            className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded border border-brand-lavender px-2 font-sans text-xs text-brand-gray sm:block"
          >
            /
          </kbd>
        </div>

        {groups.length > 1 && !words.length ? (
          <div
            ref={pillGroupRef}
            role="group"
            aria-label="Filter questions by topic"
            className="group/pill relative mb-8 flex flex-wrap justify-center gap-2"
          >
            <span ref={pillRef} aria-hidden className="gr-pill rounded-full bg-brand-primary" />
            {(["all", ...groups] as FilterValue[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`squash type-small relative z-[1] min-h-12 rounded-full px-4 ${
                  filter === value
                    ? "bg-brand-primary text-white group-data-[pill=ready]/pill:bg-transparent"
                    : "text-brand-gray hover:bg-brand-purple-soft hover:text-brand-primary"
                }`}
              >
                {value === "all" ? "All" : FAQ_GROUP_LABEL[value]}
              </button>
            ))}
          </div>
        ) : null}

        <p className="sr-only" aria-live="polite">
          {words.length ? `${visibleIds.size} ${visibleIds.size === 1 ? "question matches" : "questions match"}` : ""}
        </p>

        <div className="[perspective:1600px]">
          {faqs.map((faq) => {
            const proof =
              faq.proof === "receipt" && proofs?.receipt ? (
                <Receipt data={proofs.receipt} />
              ) : faq.proof === "timeline" && proofs?.timeline ? (
                <Timeline data={proofs.timeline} />
              ) : null;
            return (
              <details
                key={faq.id}
                id={faq.id}
                name="gr-faq"
                // Talha, 29 October 2026: nothing opens by itself. Every row
                // starts closed; a deep link or a search opens one.
                hidden={!visibleIds.has(faq.id)}
                ref={(node) => {
                  if (node) rows.current.set(faq.id, node);
                  else rows.current.delete(faq.id);
                }}
                style={{ scrollMarginTop: "6rem" }}
                /* At rest: flat, borderless, very light. Open: white, a
                   hairline border, lifted on a soft purple shadow. The
                   contrast between one raised card and a column of flat
                   ones is the whole design (HANDOVER-61 §3d). */
                className="glass-flat group mb-2 rounded-3xl transition-[transform,background-color,border-color] duration-300 ease-[cubic-bezier(0.22,0.75,0.28,1)] [transform-style:preserve-3d] open:border-brand-lavender open:bg-white open:[transform:translateZ(34px)] motion-reduce:transition-none"
              >
                <summary className="type-body flex min-h-16 cursor-pointer list-none items-start gap-4 px-6 py-4 font-medium text-brand-ink [&::-webkit-details-marker]:hidden">
                  <span aria-hidden className="w-6 shrink-0 text-brand-gray transition-colors group-open:text-brand-primary motion-reduce:transition-none">
                    {letterOf.get(faq.id)}.
                  </span>
                  <h3 className="flex-1 font-[inherit]">{highlight(faq.q, words)}</h3>
                  {/* A plus that becomes a minus: two 1.6px bars, the
                      vertical one fading as the whole mark turns 180deg. */}
                  <span
                    aria-hidden
                    className="relative mt-1 h-4 w-4 shrink-0 text-brand-gray transition-transform duration-300 group-open:rotate-180 group-open:text-brand-primary motion-reduce:transition-none"
                  >
                    <span className="absolute left-0 top-1/2 h-0.5 w-4 -translate-y-1/2 rounded-full bg-current" />
                    <span className="absolute left-1/2 top-0 h-4 w-0.5 -translate-x-1/2 rounded-full bg-current transition-opacity duration-300 group-open:opacity-0 motion-reduce:transition-none" />
                  </span>
                </summary>
                <div className="pb-6 pl-16 pr-6">
                  <p className="type-body max-w-2xl text-brand-gray">{renderAnswer(faq, words)}</p>
                  {proof}
                </div>
              </details>
            );
          })}
        </div>

        {noMatch ? (
          <div className="glass-flat rounded-3xl px-6 py-6">
            <p className="type-card-title">Ask us that directly</p>
            <p className="type-body mt-2 text-brand-ink">
              Nothing here answers &ldquo;{term.trim()}&rdquo; yet. Send it to us on WhatsApp and a person will reply before you pay
              anything.
            </p>
            <a
              href={getWhatsAppChatLink(`Hi, a question before I book: ${term.trim()}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost mt-4"
            >
              Send this question on WhatsApp
            </a>
          </div>
        ) : (
          <Glass level={2} className="mt-8 flex flex-wrap items-center gap-4 px-6 py-6">
            <p className="type-body min-w-56 flex-1 text-brand-ink">
              <b className="type-card-title mb-1 block font-normal">Still not sure?</b>
              Message us on WhatsApp and we&apos;ll answer before you pay anything.
            </p>
            <a
              href={`https://wa.me/${SITE.phone.digits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost"
            >
              WhatsApp us
            </a>
          </Glass>
        )}
      </div>
    </section>
  );
}
