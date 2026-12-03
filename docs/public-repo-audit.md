# Public repository audit

December 4, 2026, on `phase-7-prep` from `main` at `476955b`. Read-only
scan before the repository is first published. No history was rewritten
and nothing was pushed. Matches are reported by count and file, never by
value.

## Scope and method

- **Tracked files:** `git grep` over every tracked text file at `HEAD`,
  plus a binary-inclusive pass for local paths and the owner's surname.
- **History:** every added line in `git log -p` across all 550 commits
  on all local branches (86 on `main`), plus commit messages and
  author/committer metadata.
- **Images:** a script read the pixel size of every image blob reachable
  from `main` and from all local branches (PNG, JPEG, GIF and WebP
  headers; videos counted as oversized).
- Patterns: email addresses, phone numbers (nine or more digits, with or
  without a country code), `mailto:`/`tel:` links, AWS, GitHub, Slack and
  OpenAI-style tokens, private keys, `api_key`/`secret`/`token`/`password`
  assignments, `VERCEL_TOKEN`/`NPM_TOKEN`, absolute local paths
  (`/Users/`, `/home/`, `C:\Users`, `file://`, temporary folders) and dev
  or tunnel domains (`the private tunnel domain`, sish, ngrok, Cloudflare tunnels).

## Findings

| Area                  | Result                                                                                                                                                                                                                                                                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phone numbers         | None in tracked files, history or commit messages. Every long digit run is a font weight list, a stock-photo filename, an SVG viewBox, a type specimen or a random-number constant.                                                                                                                                  |
| Email in content      | None of the owner's. Tracked files contain only a `hello` placeholder at the reserved `example.com` domain (prototypes and one wireframe) and the font foundry's address required in the Share Tech OFL notice. History adds only `example.com` and `example.org` placeholders.                                      |
| **Email in metadata** | **164 commits record the owner's personal address as author and committer, including all 86 on `main` and the commits on this branch.** The other 386 commits use a GitHub no-reply address. Publishing any of the 164 publishes that address. Commit messages contain only the agents' no-reply co-author trailers. |
| Secrets               | None in tracked files or history.                                                                                                                                                                                                                                                                                    |
| Local paths           | None in tracked files (text or binary) or history.                                                                                                                                                                                                                                                                   |
| Dev domains           | None. No `tunnel-host`, sish, ngrok or tunnel host anywhere.                                                                                                                                                                                                                                                              |
| Owner's photo         | Not tracked. The About portrait is an AI-generated scene made with the owner's photo as a likeness reference. Only grids up to 192 × 64 are tracked. The reference photo and masters stay in the ignored `lab-assets/`.                                                                                              |
| Third-party photos    | `lab/assets/` and `lab/prepared/` track stock photos and clips, including a 900 × 600 portrait of a person, used in Phase 4 tests. The prep script names a Pexels source for the portrait. Licence records for each file are not in the repository.                                                                  |
| Oversized images      | 169 files at `main`'s tip exceed 200 × 70 px (32.5 MB). Another 56 oversized blobs (8.3 MB) exist only in `main`'s history. See below.                                                                                                                                                                               |
| Shipped documentation | `public/hero/README.md` and `public/fonts/LICENSES.md` are deployed as `/hero/README.md` and `/fonts/LICENSES.md`. The hero notes mention the likeness reference. `dist/` also ships all 614 hero PNGs (2.8 MB), of which the pages reference 22; the rest serve the development comparison.                         |
| Untracked notes       | `AGENTS.md` and `PROJECT_BRIEF.md` exist in the main checkout untracked and are not in `.gitignore`. A broad `git add` would publish them.                                                                                                                                                                           |

Fixed on this branch: `.gitignore` now excludes `.vercel/` and `.env*`
files, so a Vercel CLI link or local environment file cannot be committed.

## Oversized images on `main`

The privacy rule allows committed images up to 200 × 70 px and keeps
screenshots and full-size masters git-ignored. These predate the rule.

| Folder                    | Files at tip | Size at tip | Largest                                |
| ------------------------- | -----------: | ----------: | -------------------------------------- |
| `docs/screenshots/`       |           80 |     14.3 MB | 1440 × 900 page captures, up to 378 KB |
| `lab/screenshots/`        |            9 |      6.3 MB | 1000 × 3600, 1.65 MB                   |
| `prototypes/screenshots/` |           14 |      3.7 MB | 1340 × 906                             |
| `wireframes/phase3/`      |           13 |      2.4 MB | 1170 × 1340                            |
| `lab/prepared/`           |           24 |      2.2 MB | stock stills and MP4 clips             |
| `wireframes/phase2/`      |           19 |      1.8 MB | 800 × 2400                             |
| `lab/assets/`             |            9 |      1.7 MB | 900 × 600 stock photos and MP4 clips   |
| `prototypes/assets/`      |            1 |     14.5 KB | 480 × 160                              |

History-only blobs reachable from `main`: 50 earlier
`prototypes/screenshots/` captures (6.7 MB), 2 `lab/screenshots/` (1.3 MB),
3 `wireframes/phase2/` (0.3 MB) and 1 `wireframes/phase3/` (0.06 MB).
The local object store is 55.6 MiB packed for all branches.

Removing the files at the tip (`git rm --cached` plus ignore rules) stops
new copies but leaves all 41 MB in history, and readers can still fetch
them from any old commit. Only a history rewrite removes them, and it is
cheapest now, while no remote exists. The PROGRESS and DECISIONS entries
link many of these screenshots, so those links need a decision too
(drop them, or keep a small number below the size cap).

## Proposed separate step (needs owner approval)

Not done here. Proposed as one reviewed step before the first push:

1. Decide which screenshots, wireframe sheets and lab media to keep
   outside Git (for example in the ignored `lab-assets/`) and update the
   documentation links.
2. Rewrite `main` with `git filter-repo` (not installed here) to drop
   those paths from every commit and to map the personal author address
   to a GitHub no-reply address with a mailmap. Run it on a fresh clone,
   compare the trees, and keep the old repository as a local backup.
3. Push only the rewritten `main`. Leave the exploration branches local
   unless they are also rewritten, since every one of them carries the
   same metadata.
4. Set the repository's commit email to the GitHub no-reply address
   before any new commit, and enable GitHub's "Block command line pushes
   that expose my email".

Each step changes commit IDs on `main`. Existing worktrees and branches
would need rebasing onto the rewritten history.
