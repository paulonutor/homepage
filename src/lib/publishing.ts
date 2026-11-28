type Audience = "site" | "published";

export function publishingFilter(audience: Audience = "site") {
  const { CI, INCLUDE_DRAFTS, NODE_ENV, VERCEL_ENV } = process.env;
  const isProductionDeploy =
    VERCEL_ENV === "production" ||
    (!VERCEL_ENV && (CI === "true" || CI === "1") && NODE_ENV === "production");
  const showDrafts =
    audience === "site" &&
    !isProductionDeploy &&
    (import.meta.env.DEV || INCLUDE_DRAFTS === "1");
  return ({ data }: { data: { draft: boolean } }) => !data.draft || showDrafts;
}

export type { Audience };
