# Progress

- **Phase 1 – Homepage wireframes:** approved (B2: top bar, prominent dot-matrix hero, bottom-left knocked-out title panel). Committed.
- **Phase 2 – Page composition:** alternatives reviewed (`wireframes/phase2/`). Direction chosen per template (see DECISIONS.md). Pending: About page contents discussion, revised wireframes (centered narrower layout, optional writing sidebar), then approval to advance.

## Roadmap additions

- Phase 2 (remaining): wireframes for About and Work, revised W-2 and A-2 (centered, narrower), then approval.
- Phase 3 (design system): includes the color discussion; palette must be approved before Phase 6.
- Phase 6 (Astro implementation) milestone: CV content collection and `/cv` print page.
- Phase 7 (deployment) milestone: automatic `cv.pdf` generation in CI/build, pending approval of the approach.

- **Phase 2 status (2026-11-27):** all templates wireframed in the centered 60rem layout (`wireframes/phase2/rev/`, screenshots in `screenshots-rev/`): writing index, article, project index, project detail, About, Work. Approved. Phase 3 (design system) in progress: palette, type, spacing specimens.

- **Phase 3 (2026-11-27):** first palette round (A paper/orange, B silver/blue, C fern) reviewed; user wants an old-tech hi-fi/industrial scheme (LEDs, dot-matrix, VFD, silver) with strong contrast. Second round: `wireframes/phase3/compare-colors.png` (VFD, amber LED, red LED, mono LCD). Awaiting choice.

- **Phase 3 (2026-11-27):** palette direction 2D (light and dark) and type T2 chosen. Token proposal (spacing, type scale, layout, dot cell 1rem) and viewport specimens in `wireframes/phase3/system-*.png`. Approved. Phase 4 (dot-matrix lab) next.

- **Phase 4 (2026-11-27):** dot-matrix lab built in `lab/` (photos, video, renderer comparison; screenshots in `lab/screenshots/`). Findings and a renderer recommendation are proposals awaiting user approval. Test media is in git-ignored `lab-assets/`; small derived copies are in `lab/assets/`.

- **Phase 4 (2026-11-27):** round true-colour pixel mode preferred; tower, kite and waves are the suitable test assets. Awaiting explicit approval to close Phase 4.

- **Phase 4 closed (2026-11-28):** approved. 3:1 hero set prepared with `lab/prep/prep-assets.sh`; no-JS fallback approach approved. Phase 5 (high-fidelity prototypes) not yet started; waiting for go-ahead and hero asset choice.

- **Phase 5 (2026-11-28):** high-fidelity prototypes built in `prototypes/` (7 pages, light and dark, 3 widths; screenshots in `prototypes/screenshots/`), cross-reviewed once by Codex, fixes applied. Awaiting user approval before Phase 6 (Astro).

- **Phase 5 approved (2026-11-28).** Phase 6 started with an architecture proposal (ARCHITECTURE.md draft by Codex, awaiting approval); no Astro scaffolding yet.
- **Phase 6 (2026-11-28):** ARCHITECTURE.md drafted by Codex (proposal, awaiting approval).
