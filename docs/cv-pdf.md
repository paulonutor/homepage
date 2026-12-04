# CV PDF: proposed approach

Status: proposal, not approved (2026-12-04). The roadmap in
[DECISIONS.md](../DECISIONS.md#scope-additions-2026-11-27) plans a typed CV
collection, a print-styled `/cv` page and a generated `cv.pdf`. The CV
collection exists and feeds About. **The `/cv` page does not exist yet**, so
there is nothing to print in production today.

## Options

| Option                                                                | How it works                                                                                                    | For                                                                                                 | Against                                                                                                                                                                                                     |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Print `/cv` with Playwright in the Vercel build                    | `npm run build`, then print the built page with Chromium and write `dist/cv.pdf` before Vercel uploads `dist/`. | Always current. Nothing binary in Git.                                                              | Every Vercel build downloads Chromium (the headless shell alone is about 200 MB unpacked) and needs system libraries the Vercel build image is not known to provide. Slower, fragile builds for every page. |
| B. Print `/cv` in GitHub Actions and attach it as a workflow artifact | CI prints the PDF from the production-like build and uploads it.                                                | Reuses the Chromium that CI already installs. Lets the owner review each PDF.                       | The artifact does not reach Vercel unless CI deploys, which would replace Vercel's Git integration and need a Vercel token in GitHub.                                                                       |
| C. Print locally or in CI, review it and commit `public/cv.pdf`       | Run the opt-in script when the CV changes, check the PDF, commit it.                                            | Vercel serves a static file and builds stay Chromium-free. The PDF is reviewed before it is public. | A binary in a public repo; each revision stays in history (tens of KB). Can drift from the page if nobody regenerates it.                                                                                   |
| D. No PDF; readers print `/cv` themselves                             | A print stylesheet only.                                                                                        | Nothing to maintain.                                                                                | No downloadable file, which the roadmap asked for.                                                                                                                                                          |

## Recommendation

**C, with B as the safety net.** Generate the PDF with Playwright's Chromium
from the built `/cv/` page (no new dependency), review it, and commit it to
`public/cv.pdf` when the CV data changes. Add a CI job that prints the PDF
from each production build and uploads it as an artifact, so a reviewer can
compare it with the committed file. This keeps Vercel builds portable and
free of Chromium, and nothing private can reach production without a
reviewed commit.

Only the first step is implemented, as an opt-in script. Nothing in the
build, CI or deployment runs it, and its output is git-ignored. Committing a
PDF, the CI artifact and a public download link wait for owner approval and
for the `/cv` page.

```sh
INCLUDE_DRAFTS=1 npm run build   # or npm run build once the CV is public
npm run cv:pdf                   # prints /cv/ to dist/cv.pdf
node scripts/cv-pdf.mjs --path /about/ --out dist/about.pdf   # any built page
```

## Privacy

- The PDF prints the same page readers see, built from
  `src/content/cv/profile.json`, which holds no phone number or email.
- [`scripts/cv-pdf.mjs`](../scripts/cv-pdf.mjs) refuses to write the PDF
  when the page text or links contain an email address, a phone number, or a
  `mailto:`, `tel:` or `sms:` link. It uses the same patterns as the
  repository's contact-details test.
- The output goes to `dist/`, which is git-ignored and rebuilt by every
  deployment, so a local PDF never ships by accident.
- Internal links in the PDF point at the build's canonical origin
  (`SITE_URL`, or Vercel's production domain), not at the temporary local
  server the script uses.
- Chromium writes the page title as the PDF title and records no author
  email. The file carries the generation date in its metadata.

## Accessibility

- The script asks Chromium for a tagged PDF (`tagged: true`) with an outline
  from the headings (`outline: true`). The structure comes from the page's
  semantic HTML, and the document language from `lang="en"`.
- The text stays real text, so it can be selected, searched and read aloud.
- Not verified: PDF/UA conformance (veraPDF or PAC) and screen-reader
  reading order in Acrobat and Preview. Do both before a PDF is published.
- The `/cv` page needs a print stylesheet: no hero animation, no navigation
  chrome, black text and link URLs written out where they matter.

## Open for the owner

- Approve the approach (C with B, or another).
- Approve building the `/cv` page and its print design.
- Decide whether the CV and PDF are public at all, and which roles, dates
  and employer names they include.

## Verification (2026-12-04)

No `/cv` page exists, so `npm run cv:pdf` stops with "/cv/ returned 404".
To exercise the script, it printed the draft About page from a review
build (`--path /about/`):

- A three-page, 294 KB A4 PDF with a structure tree, `MarkInfo`,
  `/Lang en`, an outline and one tagged H1.
- No email address, phone number, `mailto:` or `tel:` link in the
  extracted text or link annotations (checked with pypdf in a scratch
  environment). Internal links use the build's canonical origin.
- Metadata: title, Chromium creator and producer, and creation dates only.
- With a phone number and a `mailto:` link injected into the page, the
  script refused to write the PDF.
- The About page prints its header, theme button and hero; a dedicated
  `/cv` print stylesheet would leave them out and shrink the file.
