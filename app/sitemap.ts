import type { MetadataRoute } from "next";
import { abs } from "@/lib/seo/site";
import { listAuthors } from "@/lib/seo/authors";
import { CLUSTERS, isPublishableHub } from "@/lib/blog/clusters";
import { listPublishedForSitemap } from "@/lib/studio/blog";
import { isIndexableAreaPage, listPublishedAreaPages } from "@/lib/airQuality/areaPages";
import { DIRECTORY_MIN_PRACTITIONERS, publicSitemapRows } from "@/lib/practitioners/directory";

/**
 * sitemap.xml
 *
 * Now async, because published posts come from the database. Without this the
 * blog was undiscoverable except by crawling links — the single biggest gap in
 * the first pass.
 *
 * ── What is deliberately excluded ────────────────────────────────────────────
 * `/booking` is a `redirect()`, not a page — listing a redirecting URL is an
 * error in its own right. Funnel step routes are stateful, near-duplicate and
 * thin. `/preview`, `/p/*` (client photographs), the studio and the API are all
 * private or noise.
 *
 * Only canonical, indexable, standalone pages belong here.
 *
 * ── Why static pages carry no `lastModified` (HOTFIX-10 §2) ─────────────
 * They used to emit `new Date()`, which is BUILD time, not content-change
 * time — every static page shared one timestamp that moved on every
 * deploy, whether or not a word had changed. Google discounts `lastmod` it
 * cannot trust, and one untrustworthy value lowers confidence in the whole
 * file. Omitting it is strictly better than lying about it.
 *
 * Blog posts keep a real `lastModified`, because theirs comes from the
 * database row's `updated_at` and genuinely tracks the content.
 *
 * `changeFrequency` and `priority` are kept as-is deliberately: Google
 * largely ignores both, so they are not worth tuning either way.
 */
type Entry = MetadataRoute.Sitemap[number];

// Revalidate rather than fully static: the post set changes when the studio
// publishes, and the DB read runs at runtime where Supabase env is present.
export const revalidate = 3600;

const STATIC_ROUTES: {
  path: string;
  priority: number;
  changeFrequency: Entry["changeFrequency"];
}[] = [
  { path: "/", priority: 1.0, changeFrequency: "weekly" },
  // The page that answers "what do I actually get?" — high priority
  // because it is the one conversion asset that is also indexable prose.
  { path: "/sample-assessment", priority: 0.9, changeFrequency: "monthly" },
  // Sourced, figure-by-figure comparison — the kind of page that earns
  // citations rather than just ranking.
  { path: "/compare", priority: 0.8, changeFrequency: "monthly" },
  { path: "/blog", priority: 0.8, changeFrequency: "weekly" },
  // Handover 73 Part 5 — the Pakistan service page.
  { path: "/online-skin-consultation-pakistan", priority: 0.8, changeFrequency: "monthly" },
  { path: "/about", priority: 0.7, changeFrequency: "monthly" },
  { path: "/credentials", priority: 0.5, changeFrequency: "monthly" },
  // HANDOVER-54 §2.2 — practitioner recruitment, fed by the careers articles.
  { path: "/join", priority: 0.6, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
  { path: "/editorial-policy", priority: 0.4, changeFrequency: "yearly" },
  // Handover 73 Part 3.2 — the assessment process, linked from every article.
  { path: "/how-assessments-work", priority: 0.5, changeFrequency: "monthly" },
  // Handover 81 Parts 6 and 7.
  { path: "/how-to-photograph-your-skin", priority: 0.5, changeFrequency: "yearly" },
  { path: "/press", priority: 0.4, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  // Handover 75 Part 3: Safepay requires a findable refund policy.
  { path: "/refunds", priority: 0.3, changeFrequency: "yearly" },
];

/**
 * Air-quality entries, generated from the DATABASE — HANDOVER-35 §5.3.
 *
 * It used to map a hardcoded city list gated on an API key. Two problems:
 * the list could drift from what the site actually serves, which is how
 * four URLs were silently omitted before, and the key gate is the wrong
 * question now that readings come from a cron rather than a request-time
 * fetch. A city is in the sitemap when it is PUBLISHED, which is the same
 * condition the route itself uses to decide whether to 404.
 *
 * Handover 87: only cities Google is asked to index (Pakistan, plus any slug
 * allowlisted in areaPages.ts), and no `lastmod`. The copy's `updated_at`
 * sat frozen for months beside an hourly changefreq, and the reading's
 * `fetched_at` is not an edit (HOTFIX-40 §3), so neither is given.
 */
async function airQualityEntries(): Promise<MetadataRoute.Sitemap> {
  // Handover 87 §3.3: only the cities Google is asked to index.
  const cities = (await listPublishedAreaPages()).filter(isIndexableAreaPage);
  if (cities.length === 0) return [];

  return [
    { url: abs("/air-quality"), changeFrequency: "daily", priority: 0.6 },
    ...cities.map((c) => ({
      url: abs(`/air-quality/${c.slug}`),
      // hourly is honest here: the cron writes every thirty minutes.
      changeFrequency: "hourly" as const,
      priority: 0.6,
      // Handover 87 §3.4: no lastmod. The copy's date sat frozen beside an
      // hourly changefreq, and the hourly reading is not an edit (HOTFIX-40
      // §3), so neither date is one Google should be given here.
    })),
  ];
}

/**
 * Handover 63 — the directory and every profile, but only while the
 * directory exists (three approved practitioners). Below that both routes
 * 404, and a sitemap must not list a 404.
 */
async function practitionerEntries(): Promise<MetadataRoute.Sitemap> {
  // Handover 67 §6.2: generated from practitioner_public, so the sitemap can
  // never list someone the directory does not show, nor miss someone it does.
  const practitioners = await publicSitemapRows();
  if (practitioners.length < DIRECTORY_MIN_PRACTITIONERS) return [];
  return [
    { url: abs("/practitioners"), changeFrequency: "weekly", priority: 0.8 },
    ...practitioners.map((p) => ({
      url: abs(`/practitioners/${p.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.6,
      ...(p.updatedAt ? { lastModified: new Date(p.updatedAt) } : {}),
    })),
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((r) => ({
    url: abs(r.path),
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  // Author pages carry the credentials that make YMYL content defensible, so
  // they are worth indexing in their own right.
  const authorEntries: MetadataRoute.Sitemap = listAuthors().map((a) => ({
    url: abs(`/authors/${a.slug}`),
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  // Real `lastModified` per post — the one place in this file where the
  // value actually tracks the content. Crawlers use it to decide what to
  // re-fetch; lying about it trains them to ignore it everywhere.
  const posts = await listPublishedForSitemap();
  const postEntries: MetadataRoute.Sitemap = posts.map((p) => ({
    url: abs(`/blog/${p.slug}`),
    lastModified: new Date(p.updatedAt),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  // Handover 73 Part 4: a topic hub is listed once it has a written
  // introduction and at least one published post. Its date is its newest post's.
  const hubEntries: MetadataRoute.Sitemap = Object.entries(CLUSTERS)
    .filter(([key, c]) => isPublishableHub(c) && posts.some((p) => p.cluster === key))
    .map(([key]) => ({
      url: abs(`/blog/${key}`),
      lastModified: new Date(
        Math.max(...posts.filter((p) => p.cluster === key).map((p) => new Date(p.updatedAt).getTime())),
      ),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  return [
    ...staticEntries,
    ...await airQualityEntries(),
    ...await practitionerEntries(),
    ...authorEntries,
    ...hubEntries,
    ...postEntries,
  ];
}
