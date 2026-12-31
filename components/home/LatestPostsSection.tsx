import SectionHeading, { Em } from "@/components/design/SectionHeading";
import Image from "next/image";
import Link from "next/link";
import { getPostHeroes } from "@/lib/blog/postHero";
import { listPublishedPosts } from "@/lib/studio/blog";

/**
 * HOTFIX-10 §1a — the blog was orphaned.
 *
 * Nothing on the homepage linked to a single post; the only route in was a
 * "Blog" item in the footer, leaving every article three clicks deep with
 * almost no internal link equity. That is a large part of why Search
 * Console reports them as "Discovered – currently not indexed" with
 * `Last crawled: N/A` — Google reads a page nothing links to as a page that
 * does not matter.
 *
 * Renders nothing at all when there are no published posts, so it can never
 * leave an empty section on the homepage.
 */
function formatDate(value: string | null) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function LatestPostsSection() {
  const posts = (await listPublishedPosts()).slice(0, 3);
  // HANDOVER-45 — only media-library heroes, which have real dimensions.
  // The raw hero_image_url pointed at undeployed files and rendered as
  // empty boxes on all three cards.
  const heroes = await getPostHeroes();
  if (posts.length === 0) return null;

  return (
    <section className="section-y">
      <div className="content-wrap">
        <SectionHeading
          align="center"
          title={
            <>
              Skin, <Em>explained</Em>
            </>
          }
          lead="Straight answers about what your skin is actually doing, written and reviewed by a certified practitioner."
        />

        <ul className="mt-12 grid gap-6 lg:grid-cols-3">
          {posts.map((post) => (
            <li key={post.slug}>
              <Link
                href={`/blog/${post.slug}`}
                className="glass-flat flex h-full flex-col overflow-hidden rounded-3xl transition-colors hover:border-brand-lavender"
              >
                {/* HOTFIX-47 §3.3: no hero, no image area. A text-only card
                    reads as deliberate; an empty box reads as broken. */}
                {heroes[post.slug] ? (
                  <span className="relative block aspect-[16/9] w-full overflow-hidden bg-brand-purple-soft">
                    <Image
                      src={heroes[post.slug].url}
                      alt={heroes[post.slug].alt}
                      fill
                      loading="lazy"
                      sizes="(max-width: 1024px) 100vw, 28rem"
                      className="object-cover"
                    />
                  </span>
                ) : null}
                <span className="flex flex-1 flex-col p-6">
                  {post.publishedAt ? (
                    <time
                      dateTime={post.publishedAt}
                      className="type-eyebrow text-brand-gray"
                    >
                      {formatDate(post.publishedAt)}
                    </time>
                  ) : null}
                  <span className="type-card-title mt-2">
                    {post.title}
                  </span>
                  {post.excerpt ? (
                    <span className="type-body mt-2 line-clamp-2 flex-1 text-brand-ink sm:line-clamp-none">
                      {post.excerpt}
                    </span>
                  ) : null}
                  <span className="type-small mt-4 font-medium text-brand-primary underline underline-offset-2">
                    Read the article
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-8 text-center">
          <Link
            href="/blog"
            className="btn-ghost"
          >
            Read all articles
          </Link>
        </div>
      </div>
    </section>
  );
}
