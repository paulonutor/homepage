export function reviewMode(dev) {
  const { CI, INCLUDE_DRAFTS, NODE_ENV, VERCEL_ENV } = process.env;
  const isProductionDeploy =
    VERCEL_ENV === "production" ||
    (!VERCEL_ENV && (CI === "true" || CI === "1") && NODE_ENV === "production");
  return !isProductionDeploy && (dev || INCLUDE_DRAFTS === "1");
}
