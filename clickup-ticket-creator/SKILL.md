---
name: clickup-ticket-creator
description: >-
  Creates or updates a ClickUp ticket based on current code changes.
  Triggers ONLY on the explicit slash command /clickup-ticket-creator.
  Checks unstaged changes first, then staged, then last commit if nothing
  else is found. Searches ClickUp globally first — if a matching task is found,
  project and list are inferred from it automatically. Falls back to project
  detection only when creating a new ticket. Classifies automatically into
  Développement / Anomalies / Améliorations based on English commit conventions
  (feat, fix, refactor, etc.) and branch name patterns. Always asks the user to
  confirm all ticket details before any ClickUp action. Assigned to the
  authenticated ClickUp connector user automatically.
  Compatible with Claude Code terminal and Claude Code VSCode extension.
  DO NOT trigger on general conversation — only on /clickup-ticket-creator.
metadata:
  origin: community
  author: CoachPereire
  version: "1.4.0"
---

# ClickUp Ticket Creator

Creates or updates a ClickUp ticket from your code changes.
Triggered only by `/clickup-ticket-creator`.

---

## Phase 0 — Detect the Source of Changes

First, verify this is a git repository:

```
git rev-parse --is-inside-work-tree
```

If this command fails or returns an error → display:
> "Ce dossier n'est pas un dépôt git. Veux-tu créer un ticket manuellement ?"
Wait for the answer. If yes, ask the user to describe the change and jump to Phase 2.

If it is a git repo, check in this order, take the first non-empty source:

1. **Unstaged changes** : `git diff`
2. **Staged changes** : `git diff --staged`
3. **Last commit** : `git show --stat HEAD` + `git log -1 --pretty=%B`

If nothing found anywhere → display:
> "Aucun changement détecté dans ce dépôt. Veux-tu créer un ticket manuellement ?"
Wait for the answer before continuing.

If only the last commit is available (1 and 2 are empty) → ask:
> "Aucun changement en attente. Veux-tu créer un ticket basé sur ton dernier commit : *[commit title]* ?"

---

## Phase 1 — Analyze the Changes

From the identified source, extract:
- Modified / added / deleted files
- The main intent of the change
- Write a one-sentence summary **in French** (used as the ClickUp search query and ticket title basis)

---

## Phase 2 — Resolve Current User

Call `clickup_resolve_assignees` to get the authenticated user's ClickUp ID.
Store this ID — it is required for both search matching and task creation/update.

If the call fails → display:
> "Impossible de récupérer ton identifiant ClickUp. Vérifie que le connecteur est bien authentifié."
And abort.

---

## Phase 3 — Global Task Search (Search First)

Call `clickup_search` with the French summary from Phase 1 as the query, **workspace-wide** (no project or list filter). Limit to top 5 results.

Evaluate each result:
1. Title or description significantly overlaps with the diff summary, **OR**
2. Task is assigned to the current user (Phase 2 ID) with status `In Progress` or `Open`

**If one clear match** → extract its project, list, and all metadata from the result. No need for project detection — skip to Phase 5.

**If multiple plausible matches** → list them and ask:
> "J'ai trouvé plusieurs tâches qui pourraient correspondre. Laquelle faut-il mettre à jour ?
>   1. #1234 — [title] · [project / list]
>   2. #1456 — [title] · [project / list]
>   3. Aucune — créer un nouveau ticket"

**If no match found** → proceed to Phase 4 to detect the project for new task creation.

---

## Phase 4 — Project & List Detection (New Task Only)

*Only reached when Phase 3 found no existing task.*

### 4a — Classify the task type (new task only)

*Skip this step if Phase 3 returned a match — the list is already known from the existing task.*

| Signals in diff / commit message / branch name | Liste ClickUp |
|---|---|
| new feature, add, implement, create, `feat:`, `feature/*`, `feat/*` | Développement |
| fix, bug, error, crash, broken, issue, revert, `fix:`, `bugfix/*`, `hotfix/*` | Anomalies |
| improve, refactor, optimize, clean, enhance, perf, `refactor:`, `perf:`, `chore:`, `improve/*` | Améliorations |

If signals are mixed, pick the **dominant** category.
If genuinely ambiguous, ask the user before continuing.

### 4b — Detect the project (new task only)

*Skip this step if Phase 3 returned a match — the project is already known from the existing task.*

Try in this order:
1. `git remote get-url origin` → extract repo name → match against ClickUp workspace
2. Analyze modified files (module names, imports, folder structure) to infer the project

**If a project is detected**, confirm with user:
> "D'après l'analyse, le projet ClickUp serait **[detected name]** · liste **[list]**.
> C'est correct ? Sinon, donne-moi le nom exact tel qu'il apparaît dans ClickUp."

**If no project can be detected**, call `clickup_get_workspace_hierarchy` to retrieve all spaces and lists, display them, and ask:
> "Je n'ai pas pu détecter le projet automatiquement. Voici les projets disponibles :
>   1. [Project A]
>   2. [Project B]
>   3. [Project C]
> Quel projet correspond à ce travail ?"

Never assume silently — the user must validate before continuing.

---

## Phase 5 — Prepare the Ticket

### 5a — Existing task found (from Phase 3) → update:
- Status → `Ready to test`
- Due date → set to today **only if no due date is currently set**; leave unchanged if one already exists
- Priority → `Normal` (only if currently unset)
- Add a French comment: what was done, files involved, functional impact

### 5b — No task found (from Phase 4) → new task:
- Title: short, clear description **in French**
- Description: French paragraph (summary, modified files, functional impact)
- Assigned to: the ClickUp user ID from Phase 2
- Priority: bug/crash → Urgent · feature → Normal · improvement → Normal
- Start date: today
- Due date: today
- Status: `Ready to test`

---

## Phase 6 — Mandatory Confirmation Before Execution

Show this summary and **wait for validation**:

    📋 Ticket à créer / mettre à jour

    Projet      : [ClickUp project name]
    Liste       : [Développement / Anomalies / Améliorations]
    Titre       : [task title in French]
    Assigné à   : [you — authenticated ClickUp user]
    Date d'échéance : [date]
    Priorité    : [Urgent / Normal / Low]
    Description : [first 2-3 lines of the French description]

    Tout est correct ? (oui)
    Sinon, dis-moi ce qui ne va pas et je corrige.

If the user flags an error → fix only the mentioned field,
re-display the updated summary, ask for confirmation again.
Repeat until explicit validation.

---

## Phase 7 — Execute and Report

After confirmation, call the ClickUp tools.

Display the result:

    ✅ Ticket créé / mis à jour

    #[ID] — [Title]
    🔗 [ClickUp URL]

If the URL is not available, show the ticket number only: `#[ID]`
On ClickUp error: display the error message and offer retry or abort.
