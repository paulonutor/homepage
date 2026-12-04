import { execFile } from "node:child_process";
import { cp, mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export async function withBuildFixture(
  name: string,
  verify: (fixture: {
    project: string;
    output: string;
    build: (overrides?: NodeJS.ProcessEnv) => Promise<unknown>;
  }) => Promise<void>,
) {
  const root = await mkdtemp(join(tmpdir(), `homepage-${name}-`));
  const project = join(root, "site");
  const output = join(root, "production");
  const astro = resolve("node_modules/astro/bin/astro.mjs");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ASTRO_TELEMETRY_DISABLED: "1",
  };
  delete env.INCLUDE_DRAFTS;
  for (const name of [
    "SITE_URL",
    "VERCEL",
    "VERCEL_ENV",
    "VERCEL_PROJECT_PRODUCTION_URL",
    "VERCEL_URL",
    "VERCEL_BRANCH_URL",
  ]) {
    delete env[name];
  }

  try {
    await mkdir(project);
    await Promise.all([
      cp("src", join(project, "src"), { recursive: true }),
      cp("public", join(project, "public"), { recursive: true }),
      cp("astro.config.mjs", join(project, "astro.config.mjs")),
      cp("package.json", join(project, "package.json")),
      cp("tsconfig.json", join(project, "tsconfig.json")),
      symlink(
        resolve("node_modules"),
        join(project, "node_modules"),
        "junction",
      ),
    ]);
    await verify({
      project,
      output,
      build: (overrides) =>
        run(process.execPath, [astro, "build", "--outDir", output], {
          cwd: project,
          env: { ...env, ...overrides },
        }),
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
