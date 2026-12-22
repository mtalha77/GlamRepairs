import { isIndexableAreaPage, listPublishedAreaPages } from "@/lib/airQuality/areaPages";
import { SITE } from "@/lib/seo/site";
import { listPublishedPosts } from "@/lib/studio/blog";

/**
 * /llms.txt, generated (Handover 87 §3.10).
 *
 * It was a hand-written file in /public that said "for people in Pakistan",
 * listed 13 of 33 articles and linked /pricing, which redirects. Built from
 * the same rows as the sitemap now, it cannot fall behind again: every
 * published article, every city Google is asked to index, nothing that
 * redirects. Google has said it does not use the file; other assistants do.
 */
export const revalidate = 3600;

const abs = (path: string) => `${SITE.url}${path}`;
const line = (text: string) => text.replace(/\s+/g, " ").trim();

export async function GET() {
  const [posts, cities] = await Promise.all([listPublishedPosts(), listPublishedAreaPages()]);
  const indexed = cities.filter(isIndexableAreaPage);

  const out = [
    "# GlamRepairs",
    "",
    "> Online skin assessment for clients in Pakistan and abroad. A client answers an intake form and sends photographs; a certified aesthetics practitioner reads them and writes a personal skincare plan, delivered within 24 hours. GlamRepairs gives cosmetic skincare guidance. It does not diagnose or treat medical conditions.",
    "",
    `The site also publishes air-quality pages for ${indexed.length} cities, refreshed hourly, with what the current level means for skin in that city's climate. Articles are written or reviewed by the practitioner named on each page.`,
    "",
    "## Service",
    "",
    `- [Home](${abs("/")}): What the assessment is, how it works, and what it costs.`,
    `- [Pricing and comparison](${abs("/compare")}): The current price in the visitor's currency, set against a clinic visit and trying products yourself, with sources.`,
    `- [Sample assessment](${abs("/sample-assessment")}): A complete example of the written report a client receives.`,
    `- [How assessments work](${abs("/how-assessments-work")}): What happens between the intake form and the report.`,
    `- [Practitioners](${abs("/practitioners")}): Who reads the photographs.`,
    `- [Credentials](${abs("/credentials")}): The practitioner's qualifications, each with a way to verify it.`,
    `- [Editorial policy](${abs("/editorial-policy")}): How articles are researched, reviewed and corrected.`,
    "",
    "## Air quality and skin, by city",
    "",
    `- [Air quality](${abs("/air-quality")}): Index of all city pages.`,
    ...indexed.map(
      (c) =>
        `- [${c.city}](${abs(`/air-quality/${c.slug}`)}): Live PM2.5, PM10, temperature and humidity, a three-day forecast, and skin guidance for ${c.city}.`,
    ),
    "",
    "## Articles",
    "",
    ...posts.map((p) => {
      const summary = p.excerpt ?? p.metaDescription;
      return `- [${line(p.title)}](${abs(`/blog/${p.slug}`)})${summary ? `: ${line(summary)}` : ""}`;
    }),
    "",
    "## Optional",
    "",
    `- [All articles](${abs("/blog")}): The full journal.`,
    `- [Privacy policy](${abs("/privacy")}): How client photographs and data are handled.`,
    `- [Contact](${abs("/contact")}): Email, phone and hours (Pakistan time).`,
    "",
  ].join("\n");

  return new Response(out, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
