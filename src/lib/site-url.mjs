// @ts-check

// Resolves the public origin that canonicals, social URLs, RSS and the
// sitemap share. In order:
//   1. SITE_URL, when set.
//   2. On Vercel (VERCEL=1), the project's stable production domain from
//      VERCEL_PROJECT_PRODUCTION_URL, for production and preview builds alike.
//   3. The placeholder origin.
// A Vercel production build must not ship the placeholder.

export const placeholderOrigin = "https://example.com";

/**
 * @param {string} value
 * @param {string} name
 */
function originFromUrl(value, name) {
  let url;
  try {
    url = new URL(value);
  } catch {
    url = undefined;
  }
  if (
    !url ||
    !["http:", "https:"].includes(url.protocol) ||
    url.href !== `${url.origin}/`
  ) {
    throw new Error(`${name} must be an HTTP or HTTPS origin without a path.`);
  }
  return url;
}

/**
 * Vercel's system variables carry a bare host name without a protocol.
 * @param {string} value
 * @param {string} name
 */
function originFromHost(value, name) {
  let url;
  try {
    url = new URL(`https://${value}`);
  } catch {
    url = undefined;
  }
  if (
    !url ||
    url.href !== `${url.origin}/` ||
    url.href !== `https://${value.toLowerCase()}/`
  ) {
    throw new Error(
      `${name} must be a host name without a protocol or path, such as my-site.vercel.app.`,
    );
  }
  return url;
}

/**
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {URL}
 */
export function resolveSiteUrl(env = process.env) {
  if (env.SITE_URL) return originFromUrl(env.SITE_URL, "SITE_URL");
  if (env.VERCEL === "1" && env.VERCEL_PROJECT_PRODUCTION_URL) {
    return originFromHost(
      env.VERCEL_PROJECT_PRODUCTION_URL,
      "VERCEL_PROJECT_PRODUCTION_URL",
    );
  }
  return new URL(placeholderOrigin);
}

/**
 * Throws when a Vercel production build would use the placeholder origin.
 * @param {URL} site
 * @param {NodeJS.ProcessEnv} [env]
 */
export function assertPublicSite(site, env = process.env) {
  if (
    env.VERCEL_ENV === "production" &&
    site.hostname === new URL(placeholderOrigin).hostname
  ) {
    throw new Error(
      "A Vercel production build needs the public origin. Set SITE_URL to it, " +
        'or turn on "Automatically expose System Environment Variables" in the ' +
        "Vercel project settings so the build can read VERCEL_PROJECT_PRODUCTION_URL.",
    );
  }
}
