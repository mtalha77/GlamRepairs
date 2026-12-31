import Glass from "@/components/design/Glass";
import type { Metadata } from "next";
import Link from "next/link";
import BlogIndex, { type BlogIndexPost } from "@/components/blog/BlogIndex";
import Breadcrumbs, { type Crumb } from "@/components/seo/Breadcrumbs";
import JsonLd from "@/components/seo/JsonLd";
import { CLUSTERS, isPublishableHub } from "@/lib/blog/clusters";
import { listPublishedPosts } from "@/lib/studio/blog";
import { AUTHORS } from "@/lib/seo/authors";
import { breadcrumbSchema, graph } from "@/lib/seo/schema";
import { SITE } from "@/lib/seo/site";
import { pageH1, pageMetadata } from "@/lib/seo/pageSeo";

// HANDOVER-45 — from `page_seo` ('/blog'), edited in Studio → SEO. The
// strings here are only the fallback for a missing row or failed read.
export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/blog", {
    title: "Skin Care Advice for Pakistan, Explained",
    description:
      "Straight answers about skin from a certified practitioner: what is " +
      "actually happening, what to do about it, and when to see a doctor instead.",
  });
}

// Published posts change rarely; revalidate hourly rather than per request.
export const revalidate = 3600;

function fmt(d: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function BlogIndexPage() {
  const posts = await listPublishedPosts();

  /**
   * HANDOVER-22 §7 — dates and author names are resolved here, on the
   * server, rather than in the client component that renders the cards.
   * `toLocaleDateString` follows the machine's locale, so formatting in the
   * browser would produce a different string from the one the server sent
   * and hydration would mismatch on any visitor whose locale is not en-GB.
   */
  const cards: BlogIndexPost[] = posts.map((post) => ({
    id: post.id,
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    cluster: post.cluster,
    authorName: AUTHORS[post.authorSlug]?.name ?? null,
    publishedLabel: fmt(post.publishedAt),
    readingMinutes: post.readingMinutes,
  }));

  const hubs = Object.entries(CLUSTERS).filter(
    ([key, c]) => isPublishableHub(c) && posts.some((p) => p.cluster === key),
  );

  /* Declared once, consumed twice — see components/seo/Breadcrumbs. */
  const trail: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Skin, explained", path: "/blog" },
  ];

  return (
    <main className="content-wrap section-y max-w-3xl">
      <JsonLd data={graph(breadcrumbSchema(trail))} />

      {/* HOTFIX-25 §1.2 — one hop, but it is the hop back to the homepage
          from the section root, and it is the crumb Google reads for every
          post underneath. */}
      <Breadcrumbs trail={trail} className="mb-8" />

      <header>
        <h1 className="type-display text-brand-ink">
          {await pageH1("/blog", "Skin, explained")}
        </h1>
        <p className="type-lead mt-4 max-w-xl text-brand-gray">
          Straight answers about what your skin is actually doing, written and
          reviewed by a certified practitioner. No commission from any brand,
          no miracle promises.
        </p>
      </header>

      {/* Handover 73 Part 4: the topic hubs, only those with published posts. */}
      {hubs.length ? (
        <nav aria-label="Topics" className="mt-8">
          <p className="type-eyebrow text-brand-gray">Topics</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {hubs.map(([key, c]) => (
              <li key={key}>
                <Link
                  href={`/blog/${key}`}
                  className="inline-flex min-h-12 items-center rounded-full border border-brand-lavender bg-white px-4 text-sm text-brand-ink hover:border-brand-primary hover:text-brand-primary"
                >
                  {c.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <BlogIndex posts={cards} />

      <Glass as="section" level={2} className="mt-16 p-8">
        <h2 className="type-heading text-brand-ink">
          Reading about it only gets you <em className="font-serif italic text-brand-primary">so far</em>
        </h2>
        <p className="type-body mt-4 text-brand-gray">
          Telling these patterns apart from a description is genuinely hard. A
          certified practitioner can look at your skin properly and write you a
          plan you keep.
        </p>
        {/* Straight to the funnel. `/booking` is a redirect, and linking to it
            would add a needless 3XX hop on every internal link. */}
        <Link
          href="/onboarding/step/1"
          className="btn-primary mt-6"
        >
          Get your assessment
        </Link>
      </Glass>

      <p className="mt-10 text-xs leading-6 text-brand-gray">
        Articles on {SITE.name} are general information, not a diagnosis. See our{" "}
        <Link href="/editorial-policy" className="underline underline-offset-2">
          editorial policy
        </Link>
        .
      </p>
    </main>
  );
}
