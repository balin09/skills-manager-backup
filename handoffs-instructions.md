# Automatic handoff

## Location
All handoffs are stored in `handoffs/`, grouped by module or feature. This folder is tracked in
git — the point of a handoff is for the next developer (or Claude, in a later session) to have
full context on a module someone else already worked on, so it needs to be visible to anyone who
clones the repo, not just stay on the original developer's machine.

Structure:
```
handoffs/
  CRM-Gestion/
    2026-08-04-refactor-subscription-service.md
    2026-08-01-fix-cors-laravel.md
  API-Integrations/
    2026-07-30-april-product-swap.md
  Infra/
    2026-07-28-ssl-cert-fix.md
```

Naming rules:
- Folder = the module/feature concerned (CRM-Gestion, API-Integrations, Infra, etc.).
- File = `YYYY-MM-DD-short-task-slug.md`
  (the date is when the handoff file is created, at the start of the task — not the PR date,
  which doesn't exist yet at that point. Never rename the file later to reflect the PR date.)

## Module/folder name
Suggest a folder name based on context (branch, files touched, ClickUp ticket if mentioned),
following the `Kebab-Case` or `PascalCase-With-Dashes` convention (e.g. `CRM-Gestion`,
`API-Integrations`, `Infra`, `Souscriptions`). Always ask the developer to confirm before creating
the folder — never assume it silently, even if the suggestion seems obvious.

If a similar folder already exists in `handoffs/` (e.g. `CRM-Gestion` exists and the task concerns
the CRM), suggest reusing that folder rather than creating a new, similar-but-slightly-different
one.

## Tracking file during the session
Create the file as soon as an identifiable task begins (not only at the end), and update it as
decisions are made throughout the session — not only at the end, so the reasoning isn't lost
(alternatives considered, real causes of workarounds, etc.).

Content structure:

```markdown
## What
[1-2 sentences: what was done]

## Why
[Initial problem + reason for the technical choice if not obvious, based on the actual exchanges
in the session, not generic assumptions]

## Files/areas touched
[List of modified/created files, grouped logically]

## Tested how
[Tests written/run, or manual tests performed during the session]

## Not done / to watch
[Known limitations, remaining TODOs, deliberate technical debt]

## Commands to run after merge (if applicable)
[Migrations, cache:clear, new env variables, etc.]
```

## End-of-session reminder
At the end of each work session on an ongoing task (not only at the end of the complete task),
explicitly ask the developer whether they want to update the handoff file before finishing.

## Link with ClickUp
If the task is linked to a ClickUp ticket, ask the developer whether they have one. If so, simply
offer to upload the handoff file to the corresponding ticket — the developer can also do this
themselves manually. Don't upload automatically without confirmation.

## At the end of the task (PR ready)
Generate the final PR description from the handoff file in `handoffs/`.

## Out-of-scope issues
If an issue discovered goes beyond the scope of the task (security, broken infra, broken external
dependency) → flag it explicitly to the developer outside the handoff, not just as a note under
"to watch."
