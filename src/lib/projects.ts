import { getCollection, type CollectionEntry } from "astro:content";
import { publishingFilter } from "./publishing";

export const projectStatuses: Record<
  CollectionEntry<"projects">["data"]["status"],
  string
> = {
  concept: "Concept",
  "in-progress": "In progress",
  completed: "Completed",
};

export const defaultProjectHero = {
  collection: "heroes",
  id: "record",
} as const;

export async function getProjects() {
  const entries = await getCollection("projects", publishingFilter());
  return entries.sort(
    (a, b) =>
      a.data.order - b.data.order || (a.id === b.id ? 0 : a.id < b.id ? -1 : 1),
  );
}

export function projectURL(id: string) {
  return `/projects/${id}/`;
}
