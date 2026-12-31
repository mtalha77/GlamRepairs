import Glass from "@/components/design/Glass";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ClusterHub from "@/components/blog/ClusterHub";
import EditorialStandards from "@/components/blog/EditorialStandards";
import ContextualCta from "@/components/blog/ContextualCta";
import RelatedReading from "@/components/blog/RelatedReading";
import { clusterFor, isPublishableHub } from "@/lib/blog/clusters";
import Breadcrumbs, { type Crumb } from "@/components/seo/Breadcrumbs";
import AuthorByline from "@/components/seo/AuthorByline";
import JsonLd from "@/components/seo/JsonLd";
import { getAuthor } from "@/lib/seo/authors";
import {
  breadcrumbSchema,
  faqSchema,
  graph,
  medicalArticleSchema,
  reviewedPageSchema,
} from "@/lib/seo/schema";
import Image from "next/image";
import { getPostHero, hasHero } from "@/lib/blog/postHero";
import { getPublishedPost, listPublishedPosts } from "@/lib/studio/blog";
import { extractHeadings, renderMarkdown, slugifyHeading } from "@/lib/blog/markdown";

export const revalidate = 3600;

// No build-time enumeration: the only read available here is the cookie-scoped
// anon client, and `cookies()` cannot run inside `generateStaticParams` (it
// executes at build time with no request). Returning an empty set means posts
// are rendered on first request and then cached for `revalidate` seconds —
// which also lets a newly published post appear without a rebuild.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  // Handover 73 Part 4: /blog/<cluster> is a topic hub.
  const hub = clusterFor(slug);
  if (isPublishableHub(hub)) {
    const hubTitle = `${hub.title} | Glam Repairs`;
    return {
      title: { absolute: hubTitle },
      description: hub.description,
      alternates: { canonical: `/blog/${slug}` },
      openGraph: { type: "website", title: hubTitle, description: hub.description, url: `/blog/${slug}` },
      twitter: { card: "summary", title: hubTitle, description: hub.description },
    };
  }

  const post = await getPublishedPost(slug);
  if (!post) return {};

  const title = post.metaTitle || post.title;
  const description = post.metaDescription || post.excerpt || undefined;
  const hero = await getPostHero(post.slug);

  return {
    /*
     * HOTFIX-31 §4.3 — `absolute`, so the root template does NOT append
     * " | GlamRepairs".
     *
     * The document's fix is "trim meta_title to 60", and on its own that
     * does not work: the root layout's title template adds 14 characters,
     * so a 60-character meta_title still renders a 74-character <title>.
     * The live post measured 78.
     *
     * Those 14 characters were buying nothing. Google truncates around 60,
     * so the brand suffix was being cut off in the result anyway, while
     * still pushing the words that matter out of view. A post headline is
     * self-describing and the domain is shown beside it.
     *
     * This drops every post by 14 characters. Titles still over 60 after
     * it are an editorial trim, not a code fix — see the PR.
     */
    title: { absolute: title },
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title,
      description,
      url: `/blog/${post.slug}`,
      publishedTime: post.publishedAt ?? undefined,
      modifiedTime: post.updatedAt,
      // HANDOVER-23 §1.1 — `opengraph-image.tsx` in this same route segment
      // generates a per-post typographic card, which Next attaches when no
      // image is given here. HANDOVER-45: a hero from the media library
      // wins, with its real dimensions. `hero_image_url` on its own does
      // not: every post carried one pointing at an undeployed file, which
      // made every post's og:image a 404.
      ...(hero
        ? { images: [{ url: hero.url, width: hero.width, height: hero.height, alt: hero.alt }] }
        : {}),
    },
    // HOTFIX-47 §3.4 — a large card only when there is a real photograph.
    // Without one, `summary` renders a tidy small card (X still picks up
    // the generated per-post og:image as its thumbnail) instead of
    // promising a large image the post does not have.
    twitter: {
      card: hasHero(hero) ? "summary_large_image" : "summary",
      title,
      description,
      ...(hero ? { images: [hero.url] } : {}),
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const hub = clusterFor(slug);
  if (isPublishableHub(hub)) {
    const posts = (await listPublishedPosts()).filter((p) => p.cluster === slug);
    if (!posts.length) notFound();
    return <ClusterHub slug={slug} cluster={hub} posts={posts} />;
  }

  const post = await getPublishedPost(slug);
  if (!post) notFound();
  const postHub = clusterFor(post.cluster);

  const author = getAuthor(post.authorSlug);
  const reviewer = post.reviewerSlug ? getAuthor(post.reviewerSlug) : undefined;
  const hero = await getPostHero(post.slug);

  // The registry is the source of truth for credentials. If a slug no longer
  // resolves, fail loudly rather than rendering YMYL content with no byline.
  if (!author) notFound();

  const headings = extractHeadings(post.bodyMarkdown);

  // Anchor ids are injected after rendering so the ToC links land correctly,
  // without teaching the renderer about heading ids.
  const html = renderMarkdown(post.bodyMarkdown).replace(
    /<h2>(.*?)<\/h2>/g,
    (_m, inner: string) =>
      `<h2 id="${slugifyHeading(inner.replace(/<[^>]+>/g, ""))}">${inner}</h2>`,
  );

  /*
   * HOTFIX-25 §1.2 — declared once, consumed twice: by `breadcrumbSchema`
   * below and by <Breadcrumbs> just under it. See components/seo/Breadcrumbs.
   *
   * "Skin, explained" rather than "Blog": that is the <h1> of the page this
   * crumb links to, and a breadcrumb label that disagrees with the page it
   * points at is the exact drift this single array exists to prevent. The
   * old markup said "Blog" while every visible surface said "Skin,
   * explained".
   */
  const trail: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Skin, explained", path: "/blog" },
    // Handover 73 Part 4: the post sits under its topic hub.
    ...(post.cluster && isPublishableHub(postHub) ? [{ name: postHub.title, path: `/blog/${post.cluster}` }] : []),
    { name: post.title, path: `/blog/${post.slug}` },
  ];

  return (
    <main className="content-wrap section-y max-w-3xl">
      <JsonLd
        data={graph(
          medicalArticleSchema({
            title: post.title,
            description: post.metaDescription || post.excerpt || post.title,
            path: `/blog/${post.slug}`,
            author,
            reviewer,
            datePublished: post.publishedAt ?? post.createdAt,
            dateModified: post.updatedAt,
            image: hero
              ? {
                  url: hero.url,
                  width: hero.width,
                  height: hero.height,
                  caption: hero.caption,
                  alt: hero.alt,
                }
              : undefined,
          }),
          ...(reviewer
            ? [
                reviewedPageSchema({
                  title: post.title,
                  description:
                    post.metaDescription || post.excerpt || post.title,
                  path: `/blog/${post.slug}`,
                  reviewer,
                  datePublished: post.publishedAt ?? post.createdAt,
                  dateModified: post.updatedAt,
                  reviewedAt: post.reviewedAt,
                }),
              ]
            : []),
          breadcrumbSchema(trail),
          // FAQPage only when the questions are on the page — they render
          // below, from the same array.
          ...(post.faq.length
            ? [faqSchema(post.faq.map((f) => ({ question: f.q, answer: f.a })), `/blog/${post.slug}`)]
            : []),
        )}
      />

      {/* Replaces a lone "Skin, explained" back-link, which was the only
          visible navigation on a post and gave a reader no sense of where
          the post sat. */}
      <Breadcrumbs trail={trail} className="mb-8" />

      {/* HANDOVER-89 §3: glass on the header only; the article itself sits
          on the solid reading surface below. */}
      <Glass as="header" level={2} className="p-6 sm:p-8">

      {post.cluster && isPublishableHub(postHub) ? (
        <Link
          href={`/blog/${post.cluster}`}
          className="type-eyebrow text-brand-primary hover:underline"
        >
          {postHub.title}
        </Link>
      ) : post.cluster ? (
        <p className="type-eyebrow text-brand-primary">
          {post.cluster}
        </p>
      ) : null}
      <h1 className="type-display mt-2 text-brand-ink">
        {post.title}
      </h1>
      {post.excerpt ? (
        <p className="type-lead mt-4 text-brand-gray">
          {post.excerpt}
        </p>
      ) : null}

      <div className="mt-6">
        <AuthorByline
          author={author}
          reviewer={reviewer}
          datePublished={post.publishedAt ?? post.createdAt}
          reviewedAt={post.reviewedAt}
          dateModified={post.updatedAt}
        />
      </div>
      </Glass>

      <div className="surface-reading mt-6 rounded-4xl p-6 sm:p-12">
      {hero ? (
        /*
         * HANDOVER-45 §4.5 — the hero is the likely Largest Contentful Paint
         * element, so it loads eagerly at high priority (`priority`), and its
         * stored width and height reserve the space before it arrives.
         * Every other image on the site stays lazy.
         */
        <figure>
          <Image
            src={hero.url}
            alt={hero.alt}
            width={hero.width}
            height={hero.height}
            priority
            sizes="(max-width: 700px) 100vw, 672px"
            className="h-auto w-full rounded-2xl"
          />
          {hero.caption || hero.credit ? (
            <figcaption className="mt-2 text-xs leading-6 text-brand-gray">
              {hero.caption}
              {hero.caption && hero.credit ? " " : ""}
              {hero.credit ? <span>{hero.credit}</span> : null}
            </figcaption>
          ) : null}
        </figure>
      ) : null}


      {headings.length > 2 ? (
        <nav className={`${hero ? "mt-10" : ""} rounded-3xl border border-brand-gold-edge px-6 py-4`}>
          <p className="type-eyebrow text-brand-gray">
            On this page
          </p>
          <ul className="type-small mt-4 space-y-2">
            {headings.map((h) => (
              <li key={h.id}>
                <a href={`#${h.id}`} className="underline-offset-2 hover:underline">
                  {h.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {/* Content is escaped before markdown rendering — see lib/blog/markdown.ts */}
      <article
        className="prose-gr mt-10"
        dangerouslySetInnerHTML={{ __html: html }}
      />

      {/* Handover 79 Priority 3: one line tied to this post's subject. */}
      <ContextualCta slug={post.slug} cluster={post.cluster} />

      {post.faq.length ? (
        <section className="mt-14" aria-labelledby="post-faq">
          <h2 id="post-faq" className="type-heading text-brand-ink">
            Questions people ask
          </h2>
          <div className="mt-6 space-y-6">
            {post.faq.map((f) => (
              <div key={f.q}>
                <h3 className="type-body font-semibold text-brand-ink">{f.q}</h3>
                <p className="type-body mt-2 text-brand-ink">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Handover 73 Part 3.1: one constant, on every article. */}
      <EditorialStandards />
      </div>

      <RelatedReading
        currentSlug={post.slug}
        cluster={post.cluster}
        relatedSlugs={post.relatedSlugs}
      />

      <Glass as="section" level={2} className="mt-16 p-8">
        <h2 className="type-heading text-brand-ink">Not sure this is your <em className="font-serif italic text-brand-primary">pattern?</em></h2>
        <p className="type-body mt-4 text-brand-gray">
          That is exactly what an assessment is for. Answer a few questions, send
          a few photos, and get a written plan for your skin specifically.
        </p>
        {/* `/booking` redirects to the funnel — link direct, no 3XX hop. */}
        <Link
          href="/onboarding/step/1"
          className="btn-primary mt-6"
        >
          Start your assessment
        </Link>
      </Glass>
    </main>
  );
}
