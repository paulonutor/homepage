# Agent instructions

## Source of truth

Read `PROJECT_BRIEF.md` before working. Read `DESIGN.md`, `ARCHITECTURE.md`, `DECISIONS.md` and `PROGRESS.md` when they exist. Follow approved decisions; distinguish proposals from approvals. Inspect the repository and current Git status before modifying files. Preserve unrelated work.

## Project constraints

- Astro static-first, strict TypeScript, semantic HTML, native CSS, vanilla TypeScript for selective interactivity.
- No Tailwind, UI framework, component library or unnecessary dependency. Ask before changing architecture or introducing major dependencies.
- English content. Light, spacious Hi-Fi Minimalism; Share Tech for functional lettering; dot-matrix visuals as restrained signature elements.
- Derive spacing, sizing and typography from shared tokens. Use responsive layouts, progressive enhancement and WCAG 2.2 AA as the target.
- GitHub repository, Vercel previews and production hosting. Keep static output portable.

## Approval gates

Stay within the currently approved phase; the current phase and next steps live in `PROGRESS.md` and `DECISIONS.md`. Present two or three genuinely different visual alternatives for consequential design decisions using real HTML previews/screenshots at mobile and desktop sizes. Keep explanations brief. Wait for explicit user approval before selecting a direction, finalizing design tokens, changing approved design/architecture, advancing phases, merging milestones or deploying production. Routine implementation details within approved scope do not need individual approval.

## Orchestration

- The main session is the orchestrator. Claude coordinates and leads visual
  design, UX, composition and typography. Codex leads engineering, rendering,
  accessibility, verification and deployment (`providerInstanceId` "codex",
  model "gpt-6.2-sol", reasoning effort high). Claude agents do read-only
  cross-reviews. Follow the global Orchestration section and the
  `orchestrate` skill.
- Verify T3 capabilities before use; do not invent tool names or claim
  unavailable features were used.
- Parallelize independent tasks using isolated worktrees and explicit file
  ownership. Never edit shared files concurrently without coordination.
- Put explorations on their own branches with a README in the experiment
  folder. Merge only after approval and keep the history linear.
- Handoffs include objective, constraints, files or branch, acceptance
  criteria, actual test results and open issues. Cross-review meaningful
  changes once; avoid endless review loops.
- Record approvals, decisions and progress in DECISIONS.md and PROGRESS.md.
  The current phase and next steps live there. Keep commits small and
  descriptive; do not overwrite unrelated work, expose secrets or perform
  destructive Git operations.
- Privacy (public repo): no phone number or email anywhere. The owner's photo,
  full-size masters and screenshots stay git-ignored; committed images are at
  most 200x70 px.
- The owner often reads on mobile: show images inline rather than as local
  paths. Do not open a tunnel for previews without asking.

## Definition of done

For each approved implementation milestone, run relevant checks that exist (format/lint, type/Astro check, build, tests, browser/accessibility checks). Show actual visual results and report failures, untested assumptions, deviations and blockers. Do not claim tests passed unless run. Update documentation as needed and stop at the next approval gate.
