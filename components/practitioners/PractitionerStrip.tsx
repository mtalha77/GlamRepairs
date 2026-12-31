import Link from "next/link";

import PractitionerDeck from "@/components/practitioners/PractitionerDeck";
import {
  DIRECTORY_MIN_PRACTITIONERS,
  listPublicPractitioners,
  visitorPrice,
} from "@/lib/practitioners/directory";
import { getServerPricingRegion } from "@/lib/pricing/geo";

/**
 * The homepage strip (Handover 63 Part 1): the deck, a short argument beside
 * it, and one link. No filters; the link is right there for anyone who wants
 * them. It sits directly above the reviews drum, so the proof that the
 * people are real is followed at once by the proof that clients liked them.
 *
 * Gated on the count, not a flag. With fewer practitioners than the
 * directory needs, "you pick the person" is false, so it becomes "meet your
 * practitioner": the recommended card alone, linking to the full profile,
 * with no directory link and no drag hint.
 */
export default async function PractitionerStrip() {
  const all = await listPublicPractitioners(
    visitorPrice(await getServerPricingRegion()),
  );
  const open = all.length >= DIRECTORY_MIN_PRACTITIONERS;
  const practitioners = open
    ? all
    : all.slice(0, 1); // the recommended practitioner leads the list
  if (!practitioners.length) return null;
  const solo = practitioners[0];

  return (
    <section
      aria-labelledby="practitioners-heading"
      className="section-y"
    >
      <div className="content-wrap flex flex-wrap items-center justify-center gap-12">
        <div className="max-w-sm">
          <p className="type-eyebrow text-brand-accent">Your practitioner</p>
          <h2
            id="practitioners-heading"
            className="type-heading mt-2 text-brand-ink"
          >
            {open ? (
              <>
                You pick the person who{" "}
                <em className="italic text-brand-primary">reads your skin.</em>
              </>
            ) : (
              <>
                Meet the person who{" "}
                <em className="italic text-brand-primary">reads your skin.</em>
              </>
            )}
          </h2>
          <p className="type-body mt-4 text-brand-gray">
            {open
              ? "Every practitioner publishes their qualification with its reference number, the languages they work in, and how soon they can take you. Read them, then choose."
              : `${solo.name}'s qualification is published with its reference number, alongside the languages spoken and the next open time.`}
          </p>
          {open ? (
            <p className="type-small mt-4 hidden items-center gap-2 text-brand-gray sm:flex">
              <kbd className="rounded border border-brand-lavender px-2 font-sans text-xs font-semibold">
                ←
              </kbd>
              <kbd className="rounded border border-brand-lavender px-2 font-sans text-xs font-semibold">
                →
              </kbd>
              or drag the card
            </p>
          ) : null}
          <p className="mt-6">
            <Link
              href={open ? "/practitioners" : `/practitioners/${solo.slug}`}
              className="btn-ghost"
            >
              {open
                ? "See all practitioners →"
                : `Read ${solo.name.split(" ")[0]}'s full profile →`}
            </Link>
          </p>
        </div>
        <PractitionerDeck practitioners={practitioners} />
      </div>
    </section>
  );
}
