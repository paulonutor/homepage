type Audience = "site" | "published";

export function publishingFilter(audience: Audience = "site") {
  const showDrafts =
    audience === "site" &&
    (import.meta.env.DEV || process.env.INCLUDE_DRAFTS === "1");
  return ({ data }: { data: { draft: boolean } }) => !data.draft || showDrafts;
}

export type { Audience };
