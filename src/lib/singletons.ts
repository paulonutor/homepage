import { getEntry } from "astro:content";
import { publishingFilter } from "./publishing";

export async function getSingleton<C extends "about" | "work">(collection: C) {
  const entry = await getEntry(collection, collection);
  return entry && publishingFilter()(entry) ? entry : undefined;
}
