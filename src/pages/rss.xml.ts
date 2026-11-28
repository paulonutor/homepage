import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { getWriting, writingURL } from "../lib/writing";

export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error("Set Astro's site URL before generating RSS");
  return rss({
    site,
    title: "Writing · Paul",
    description: "Short notes and longer articles on design and the web.",
    items: (await getWriting("published")).map(({ id, data }) => ({
      title: data.title,
      description: data.description,
      link: writingURL(id),
      pubDate: new Date(data.publishedAt),
    })),
  });
};
