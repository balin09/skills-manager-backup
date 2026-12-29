---
name: course-library-curator
description: >-
  Audit, rank, order, ingest, and find reading equivalents for downloaded
  course libraries on disk. Use when scanning a drive or folder of courses,
  scoring/categorizing courses using online reputation, fixing broken
  file/folder numbering or Unicode sorting, merging new drops into existing
  categories with re-ranking, or mapping video courses to latest books and
  written docs.
---

# Course Library Curator

Workflow for curating local course libraries (defaults: `E:\Courses\` and `E:\AI_Projects_and_Apps\`; accept any user-supplied base path).

Operate **read-only** until the user approves the proposed moves, renames, or file creation. Consult [`references/categories_and_rubric.md`](references/categories_and_rubric.md) when scoring, categorizing, or normalizing folder names.

## Core Safety Rules

- **Confirm before mutating**: Present exact source → destination paths, rank shifts, and internal renames before modifying disk.
- **Preserve course content**: Keep suspected duplicate media files, leftover overlapping call folders, and unextracted archives intact; remove a container directory only after confirming it is completely empty (`listdir() == []`).
- **Make every live batch reversible**: Run a dry-run first, record every executed `old → new` move in a timestamped JSON undo manifest, and verify sorted listings afterward.

## Workflow Branches

Pick the branch(es) matching the request:

### 1. Scan, Categorize & Rank
1. Run `python "<skill-dir>/scripts/audit_ordering.py" "<path1>" ["<path2>" ...]` to inventory file counts, video counts, sizes, archives, wrappers, ordering defects, and `node_modules`/`.venv` bloat.
2. Separate genuine courses from non-course directories (games, backups, OS dirs, cloned repos/installers, personal markdown exports). Ignore `node_modules`/`.venv` noise when measuring courses.
3. For unreviewed courses, run `search_web` for creator track record and independent reviews (Reddit, Trustpilot, developer/practitioner forums). Check for duplicate-module overlaps with already-installed courses.
4. Score each course `/10` and assign its category using [`references/categories_and_rubric.md`](references/categories_and_rubric.md). Call out niche value vs. cross-library score when creator-platform ratings diverge sharply from the rubric.

**Done when**: Every course, archive, loose resource, and non-course item in the target path(s) is accounted for with size, counts, category, score, and ordering status.

### 2. Audit & Fix Internal Ordering
1. Identify each defect reported by `audit_ordering.py`:
   - **Bad zero-padding** (`1, 10, 2` or `Part 1, Part 10, Part 2` → `01..10`)
   - **Bold/mathematical Unicode** (`𝗗𝗔𝗬 𝟭` → NFKD → ASCII `Day 01`)
   - **Unnumbered lessons/modules**: Recover true sequence from embedded HTML scrape timestamps (`HH:MM:SS` / `HH：MM：SS`), ISO dates (`YYYY-MM-DD`) in call filenames, or curriculum progression.
   - **Duplicate numbers** (distinguish `04a`/`04b` or dotted decimals `01.1`/`01.2` before renumbering; verify whether same-size `(1)` copies are real parts or dupes).
   - **Gaps** (check if missing numbers are PDF/HTML-only lessons before flagging missing videos).
   - **Surface defects**: Leading/trailing spaces, typos (`Al` → `AI`), triple-nested wrappers, and ultra-long filenames risking Windows path limits.
2. Present the exact proposed rename map for user approval.
3. On approval, execute **child renames before parent renames**, run a dry-run asserting zero collisions/invalid chars, write the JSON rollback manifest, apply, and print verified sorted listings.

**Done when**: Every approved rename executes with zero unresolved errors, rollback manifest path is reported, and post-run directory listings sort sequentially.

### 3. Ingest New Drops & Re-Rank
1. Check whether an incoming folder is a **missing module of an existing course** (e.g., `09-Live Call Recordings` matching a course ending at `08-...`) before treating it as standalone.
2. Route each item:
   - Courses → matching category folder in `<courses-root>` formatted as `NN [X.X] Creator - Clean Title` (see [`references/categories_and_rubric.md`](references/categories_and_rubric.md) for tag stripping).
   - Loose books/PDFs/standalone talks → `<category>\_Books_and_Articles\` or `_Books_and_Guides\`.
   - Non-course code repos, installers, and notes → `<projects-root>` (default `E:\AI_Projects_and_Apps\`).
3. Present the move + re-ranking plan and wait for confirmation.
4. On approval, fix internal ordering **before** moving folders, then re-rank touched categories using a **two-phase staging pass** (`__tmp_rerank_XX__...` → final `NN [X.X] ...`) so rank shifts never collide.
5. Remove empty incoming container folders only after confirming zero remaining entries.

**Done when**: All approved items land at their final ranked paths, touched categories are contiguous `01..N`, rollback manifest is saved, and post-run listings are verified.

### 4. Reading Equivalents (Read Instead of Watch)
1. Inspect the actual on-disk module/lesson titles of the requested courses (read-only) so recommendations match real syllabus topics.
2. Search for the latest authoritative **written** replacements: books (with edition/year), official documentation, engineering blogs, whitepapers, open-source GitHub guides, and downloadable PDF workbooks. Keep recommendations strictly text-based (exclude video playlists).
3. Deduplicate shared foundational books across courses into one reference table, and map each course's modules to exact chapters/docs.
4. Save the guide as a Markdown artifact (or to disk only if requested) and verify zero placeholders and zero broken/video links.

**Done when**: Every requested course maps actual modules to verified, current written materials with a clear reading-first order.

## Windows / PowerShell 5.1 Guardrails

- Pass **`-LiteralPath`** to PowerShell cmdlets for folders containing `[8.8]` / `[MVP]` brackets.
- **Single-quote** paths containing `$` (e.g., `($299)`, `$100K`) so PowerShell does not expand them as variables.
- Chain PowerShell commands with `;` (never `&&` or `||`).
- Normalize NFKD bold Unicode safely before regex matching or renaming.
- Avoid trailing backslashes in Python `os.rename` paths (`r"E:\\"` quirks). If Python hits a transient `WinError 5` lock on a directory rename/move, retry once via PowerShell `Rename-Item -LiteralPath` or `Move-Item -LiteralPath` (never bypass real permission denials).
