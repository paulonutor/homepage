# Personal website — project brief

## Goal

Build an English-language personal website with a homepage, writing/mini-blog, individual articles, projects, project detail pages and an About page. It should feel like a personal corner of the internet, not a résumé, corporate portfolio or SaaS landing page. Use realistic draft content; do not invent biographical facts or completed projects.

## Visual direction: Hi-Fi Minimalism

- Light, spacious, professional and subtly playful; personal without looking like a game.
- Inspired by Braun, Dieter Rams, Technics, Teenage Engineering, editorial design, independent personal websites, Dribbble and Behance. Research references without copying their designs.
- Share Tech for navigation, labels, dates and functional metadata, inspired by printed industrial lettering on physical devices.
- Inter / Inter Tight are initial candidates for body and heading typography; explore alternatives visually.
- One distinctive dot-matrix visual per page where appropriate, with calm, readable content around it.
- Avoid generic AI aesthetics, gradients, glow, glassmorphism, terminal/gaming motifs, excessive cards, badges, borders, decorative icons, and dense compositions.
- Prefer real personal imagery, meaningful visual details and generous negative space. Keep the homepage selective; put detail on dedicated pages.
- Final palette, composition and proportions require approval. Light backgrounds are the default direction.

## Mathematical, responsive design system

Derive sizes and spacing from a small set of foundational CSS custom properties. Evaluate a 0.25rem spacing unit and 1.25 type ratio as starting hypotheses, not requirements.

- Define a coherent spacing scale, typography scale, vertical rhythm, line heights, gutters, reading measure, layout width, grid and image proportions.
- Use fluid sizing (`clamp()`), logical properties, Grid, Flexbox and container queries where useful. Let content determine layout changes; avoid device-specific assumptions.
- Use tokens rather than arbitrary component values. Document deliberate optical, accessibility or usability exceptions.
- Aim for comfortable reading widths (roughly 60–70ch as an initial target) and clear visual hierarchy.
- Test small and wide viewports, intermediate widths, zoom, long content and text resizing; never shrink text simply to fit a layout.

## Dot-matrix system

Explore a reusable rendering component inspired by real electronic displays. It should support static imagery and, where justified, procedural animation, photographic transformations and short video loops. Compare SVG, Canvas and pre-rendered assets against performance, visual quality and complexity.

- Keep grid density, dot geometry, palette and proportions consistent with the design system.
- Explore distinct page/article/project hero artwork using the same visual language.
- Keep meaningful text in native HTML, selectable, searchable and accessible. Decorative canvas must not duplicate accessible text; meaningful imagery needs suitable alternatives.
- Provide static fallbacks, honor reduced-motion preferences, and provide pause controls for persistent motion. Pause rendering when offscreen or hidden; avoid distracting flicker.
- Treat animation as progressive enhancement, not a prerequisite for content or navigation.

## Technical stack

- Astro, static output by default, TypeScript strict mode.
- Native semantic HTML and CSS; vanilla TypeScript for selective client interactions.
- Markdown and typed Astro content collections; MDX only if justified.
- GitHub repository and Vercel hosting with preview deployments.
- GitHub Actions for appropriate CI checks; reproducible installs with a committed lockfile.
- No Tailwind, React, Vue, component library, CSS-in-JS, database, CMS or SSR unless explicitly approved and justified.
- Prefer current stable tooling and official documentation. Keep dependencies minimal and static output portable.

## Engineering and quality

- Small composable Astro components; separate tokens, base styles, layout primitives and component-specific styles. Avoid premature abstraction.
- Essential content and navigation work without JavaScript.
- Validate content schemas; use meaningful URLs, page metadata, canonical URLs, sitemap, RSS, Open Graph metadata and useful 404 page. Add structured data only where appropriate.
- Optimize responsive images and fonts (prefer self-hosting with appropriate licenses); avoid layout shifts and unnecessary JavaScript. Establish measurable performance budgets after prototyping.
- Target WCAG 2.2 AA: semantic landmarks, heading hierarchy, keyboard support, visible focus, contrast, native controls, meaningful alternatives, touch targets, text resizing and reflow. Use ARIA only when needed.
- Add appropriate formatting, linting, Astro/type checks, production builds, Playwright and automated accessibility checks; also test manually. Use visual regression tests once designs stabilize.
- Do not claim compliance or successful testing without evidence.
- Keep secrets out of Git; do not deploy production or perform destructive repository operations without explicit approval.

## Approval-driven workflow

At each phase, present visual options for consequential design decisions and wait for explicit approval before advancing. Keep explanations short; prefer real browser previews, screenshots and working experiments. Routine internal engineering decisions may proceed within the approved scope. If no meaningful alternatives exist, show the result and explain why rather than manufacturing options.

### 1. Homepage wireframes — start here

Create at least three genuinely different low-fidelity responsive homepage wireframes. Compare composition, navigation placement, hero placement/proportions, content hierarchy, reading flow and negative space. Use monochrome, realistic short English content and consistent mobile/desktop viewport sizes (e.g. 375 and 1440 CSS px). Show side-by-side browser-rendered previews. Do not initialize the production application or finalize tokens yet. Stop for selection.

### 2. Page composition

Explore writing index, article, project index/detail and About templates. Establish shared anatomy and responsive layout primitives. Show meaningful alternatives and stop for approval.

### 3. Design system

Show typography pairings, palette, spacing scales, grid, vertical rhythm, hero proportions, links and interaction states using realistic visual specimens. Demonstrate mobile, tablet and desktop behavior. Stop for approval.

### 4. Dot-matrix lab

Build small working experiments: static imagery, photography, procedural motion and video rendering. Compare density, colors, motion and trade-offs. Demonstrate reduced-motion/static fallback behavior and report actual performance findings where available. Stop for approval.

### 5. High-fidelity prototypes

Combine approved decisions into responsive HTML/CSS prototypes. Show actual browser screenshots at representative widths. Use realistic content. Stop for approval.

### 6. Astro implementation

Implement incrementally. For each milestone, state the objective, present options for unresolved visual decisions, obtain approval, implement, run relevant checks, show visual results, report deviations/blockers and wait before advancing. Cross-review significant work. Avoid changing approved design without consent.

### 7. Deployment

Configure GitHub CI and Vercel previews. Verify production builds, accessibility and performance; document local development, content authoring and deployment. Present a final preview and obtain approval before merging milestones or deploying production.

## T3 Code orchestration

Use T3 Code as the collaboration environment. First inspect available version/capabilities rather than assuming specific tools exist.

- Claude Sonnet: initial coordinator, creative direction, wireframes, composition, typography, UX and visual review.
- Codex: engineering lead, architecture, tokens/layout implementation, rendering algorithms, accessibility, tests, CI and deployment. Also contribute independent design alternatives to avoid anchoring.
- Both can implement or review across these boundaries when helpful; roles are starting points, not exclusive capabilities.
- Use native cross-provider delegation, HTML visual replies, browser previews, worktrees, diff review and project scripts when actually available. If absent, use separate threads, self-contained HTML previews, browser screenshots and explicit handoffs instead.
- Parallelize independent tasks, isolate concurrent writes with worktrees and clear file ownership, and integrate approved foundations before dependent work. Avoid overlapping edits and excessive agent coordination.
- Coordinator consolidates visual comparisons; the user makes final decisions. One meaningful cross-review per milestone is usually enough.
- Use concise handoffs: objective, approved constraints, files/worktree, acceptance criteria, test results and open issues. Repository documents are the shared source of truth.
- Establish reusable install/dev/check/build/test scripts once the Astro project exists; do not assume scripts or T3 config schemas before checking them.

## Living documentation

Create as needed, keep concise and avoid duplicating this brief:

- `README.md`: setup, local development, content authoring, deployment.
- `DESIGN.md`: approved tokens, visual principles and component rules.
- `ARCHITECTURE.md`: technical architecture and rationale.
- `DECISIONS.md`: approved decisions and significant trade-offs.
- `PROGRESS.md`: current phase, completed work, pending approvals and handoffs.

## First task

Inspect the repository without overwriting existing work. Sonnet coordinates Phase 1, creates two distinct wireframe directions and delegates an independent third to Codex if available. Combine them into one comparable visual presentation at mobile and desktop widths. If delegation is unavailable, state that and use separate threads or produce independent alternatives directly. Stop for user approval. Do not build the production site yet.
