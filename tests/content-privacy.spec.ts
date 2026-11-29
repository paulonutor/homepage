import { spawnSync } from "node:child_process";
import { expect, test } from "@playwright/test";

const email = "[[:alnum:]._%+-]+@[[:alnum:].-]+\\.[[:alpha:]]{2,}";
// Require at least nine digits, so month values and ISO dates don't match.
const phone =
  "(^|[^[:alnum:]])(\\+?[[:digit:]]([ ()./-]*[[:digit:]]){8,})([^[:alnum:]]|$)";

test("tracked content and documentation contain no contact details", () => {
  // Search the working copies of tracked text files and report filenames only.
  const result = spawnSync(
    "git",
    [
      "grep",
      "-IlE",
      `${email}|${phone}`,
      "--",
      "src/content",
      "README.md",
      "docs",
    ],
    { encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout || result.stderr).toBe(1);
});
