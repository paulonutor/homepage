import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import { heroStylesheet } from "../../lib/hero-styles";

export const getStaticPaths = (async () =>
  (await getCollection("heroes")).map((hero) => {
    const { filename, css } = heroStylesheet(hero);
    return { params: { id: filename }, props: { css } };
  })) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(props.css, {
    headers: { "Content-Type": "text/css; charset=utf-8" },
  });
