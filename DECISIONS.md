# Decisions

## Phase 1 – Homepage wireframe direction

- **Approved (direction):** Wireframe B (top bar, editorial, writing + projects in two columns), with a more prominent dot-matrix hero and the title placed inside the hero or below it (as in A).
- **Approved:** title sits inside the hero as a knocked-out panel with dots visible on all sides (`wireframes/b2-hero.html`).
- Not yet approved: palette, tokens, typography. Phase 2 has not started.

## Phase 2 – Page composition (user feedback, 2026-11-27)

- **Writing index:** W-2 (list with excerpts, dot strip) plus an optional sidebar for categories/tags/topics.
- **Article:** A-2 (knocked-out title hero, meta info in a side rail), with a narrower, more centered content area than the wireframe.
- **Projects:** project index P-I-1 (equal cards); project detail leaning P-D-3 (full-width dot hero, centered reading column). Principle: projects are articles with extra information, so keep layouts consistent with the article page.
- **About:** B-2 without a portrait photo; the dot-matrix hero image serves as the portrait. Wireframe on hold until the page contents are agreed.
- Open: exact content width, optional-sidebar behavior on mobile, About contents. Phase 3 not started.

## Scope additions (2026-11-27)

- **Pages:** About (personal intro, skills, compact timeline, link to CV) and a separate Work page for freelancing (services, how I work, selected projects, contact). Navigation: Home, Writing, Projects, About, Work (label to be confirmed).
- **Automatic CV (future, approved as roadmap only):** CV data in a typed content collection feeding About, a `/cv` print-styled page and a generated `cv.pdf`. Build approach for the PDF (CI vs. local, Playwright) is undecided and needs approval.
- **Colors:** discussion required before any build starts; palette is not decided (see Phase 3).

## Phase 2 corrections (2026-11-27)

- **Writing index:** no sidebar. Topics, if used, appear as an optional inline filter row above the list (`W-2-topics`); plain W-2 is the default.
- **Article:** metadata is NOT a sidebar. It sits in a strip between the hero and the text; body stays a single centered column.

- **Writing index (final for Phase 2):** plain list, no sidebar and no topic filter for now; topics can be added later.

## Phase 2 approved (2026-11-27)

- All Phase 2 page compositions approved as final in `wireframes/phase2/rev/`: writing index (plain list), article (meta strip, centered column), project index (equal cards), project detail (consistent with article), About, Work. Content is placeholder.
