# Categories, Scoring Rubric & Naming Conventions

Reference consulted by `course-library-curator` when categorizing, scoring, or normalizing course folders.

## Default Library Layout (`E:\`)

- **Courses root:** `E:\Courses\`
- **Non-course dev repos, installers & exported notes:** `E:\AI_Projects_and_Apps\`
- **Always skip / leave untouched:** Games (`AnkerGames`, `SteamLibrary`, `PBZ`, `Assassin's Creed*`), backups (`SamBackup`), download temps (`DwnlData`, `msdownld.tmp`), `$RECYCLE.BIN`, `System Volume Information`.

### Standard Categories

| Folder | Scope |
| :--- | :--- |
| `01_AI_Engineering` | Agentic software systems, RAG, harnesses, loops, evals, system design, coding agents, voice agent engineering, AI dev setups. Loose PDFs/talks go in `_Books_and_Articles\`. |
| `02_AI_Automation_and_Workflows` | n8n, Make, Zapier, no-code/low-code workflows, personal AI assistants/agents (Hermes, OpenClaw, Claude Cowork), template vaults. Companion docs go in `_<Topic>_Guides\`. |
| `03_AI_Agencies_and_B2B_Services` | AI automation agencies, AI voice receptionists, client acquisition/fulfillment for AI services, high-ticket B2B retainers. |
| `04_Make_Money_Business_and_SaaS` | Bootstrapped SaaS, freelancing/Upwork, SEO/GEO/local lead gen ("rank & rent"), ecom creative strategy, audience-to-business playbooks (X, newsletters), digital products, marketing ops. Loose PDFs go in `_Books_and_Guides\`. |
| `05_Content_Video_and_AI_Filmmaking` | AI filmmaking, commercial AI production, video editing (DaVinci Resolve, Premiere), 3D (Blender), YouTube Shorts/faceless channels. Unclassified files go in `_To_Review\`. |
| `06_Mindset_Trading_and_Archive` | Split into `Mindset_and_Trading\` (self-help, psychology, trading) and `Low_Value_BBHF_and_PLR\` (thin forum rips, WarriorPlus/PLR, white-label packs, poster dumps). |

## Cross-Library Scoring Rubric (`/10`)

Score courses against the **entire library**, weighing:
1. **Practical depth & signal-to-noise** (actual execution systems, code, SOPs, templates vs. fluff/motivation)
2. **Instructor credibility & practitioner track record** (verifiable builders/exits/production experience)
3. **Independent internet reputation** (Reddit, Trustpilot, developer forums, practitioner blogs)
4. **Durability & independence** (platform-independent skills score higher than single-algorithm tactics)
5. **Freshness** (still relevant for current tooling/ecosystems)

### Rating Calibration Bands
- **9.0 – 9.5:** Elite, hype-free practitioner standard; top-tier across the entire drive.
- **8.0 – 8.9:** Strong, deeply practical, well-respected course worth prioritizing.
- **7.0 – 7.9:** Solid tactical course or strong niche playbook; may carry platform/execution caveats.
- **6.0 – 6.9:** Useful templates, narrow scope, heavy marketing hype, or replaceable by better courses on disk.
- **5.0 – 5.9:** Thin, fragmented, starter-level, high platform-policy/capital risk, or unverified.
- **< 5.0:** Old forum rips, WarriorPlus/PLR, white-label packs → route to `Low_Value_BBHF_and_PLR\`.

### Creator-Platform Rating Inflation Check
Gumroad, Skool, and Whop listings routinely sit at **4.8–4.95/5** regardless of real-world ROI because early reviewers are self-selected fans rating presentation/enthusiasm. Always calibrate against independent sources (Reddit, Trustpilot, Hacker News/dev blogs) and explain the difference between **within-niche quality** (e.g., an X growth guide being `9.0` *among X guides*) vs. **cross-library score** (e.g., `7.7` when compared against SaaS and AI Engineering).

## Folder Naming Rules

- **Ranked course folder format:** `NN [X.X] Creator - Clean Title`
  - Zero-pad `NN` to at least 2 digits (`01..20`).
  - Keep `X.X` to one decimal place.
- **Strip noisy distributor tags:** `[MVP]`, `(moneyvipprogram.com)`, `@ moneyViPprogram.com`, `_SLENDERMAN_BBHF`, `_SM_BBHF`, `(#billionaire)`, trailing prices like `($97)` / `($2,497.00)` / `($10,000.00)`.
- **Normalize text:** Convert bold mathematical Unicode (`𝗗𝗔𝗬 𝟭`) to plain ASCII (`Day 01`), trim leading/trailing spaces, fix obvious typos (`Al` → `AI`), and shorten pathologically long X/social-scraped filenames.
- **Do not flatten** multi-level course wrappers automatically if relative `.html`/`.htm` links may break — flag them for optional flattening instead.
