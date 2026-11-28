import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { getWriting, writingURL } from "../lib/writing";

export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error("Set Astro's site URL before generating RSS");
  const entries = await getWriting("published");
  const latestDate = entries
    .flatMap(({ data }) => [
      data.publishedAt,
      data.updatedAt ?? data.publishedAt,
    ])
    .sort()
    .at(-1);
  const lastBuild = latestDate ? new Date(latestDate) : new Date();

  return rss({
    site,
    title: "Writing · Paul",
    description: "Short notes and longer articles on design and the web.",
    xmlns: { dcterms: "http://purl.org/dc/terms/" },
    customData: `<lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>`,
    items: entries.map(({ id, data }) => ({
      title: data.title,
      description: data.description,
      link: writingURL(id),
      pubDate: new Date(data.publishedAt),
      customData: data.updatedAt
        ? `<dcterms:modified>${data.updatedAt}</dcterms:modified>`
        : undefined,
    })),
  });
};
