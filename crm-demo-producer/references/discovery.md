# Discovery

Goal of discovery: know what the feature does, why it exists, who uses it, where it lives in the app,
and which records show it well - before writing a single step. Both modes end in the same
`analysis/understanding.md` and the same scenario format.

## Mode A - new feature (PR + handoffs + ClickUp)

1. **PR.** `gh pr view <n> --json title,body,baseRefName,headRefName,files` then the diff against the
   test branch. Follow CLAUDE.md § Branch & routing: compare to `origin/test`; if the branch carries
   squash-merged commits, use two dots against a pinned base. Read for *functional consequences*:
   - new/changed routes (`routes/web.php`) → which pages/endpoints exist;
   - controllers/services → business rules, statuses, conditions;
   - Vue components (`resources/assets/crmComponents/`) → what the user sees and clicks;
   - `permissions:` middleware and `currentUser.can('...')` → who can see it;
   - migrations → new data shown.
2. **Handoffs.** `grep -rl "<file from the PR>" handoffs/` and the module folder. Take: intent,
   decisions, known limitations (do not demo a known limitation as a feature).
3. **ClickUp.** `clickup_get_task` (+ comments). The task is the primary business reference: business
   objective, roles, use cases, rules, acceptance criteria. The acceptance criteria are the best
   candidates for demo steps.
4. **Cross-check** and list disagreements (doc says X, code does Y, app shows Z). They go to
   checkpoint 1, never into the narration.

## Mode B - existing module

1. Find the entry points in code first, it is faster than clicking around: `routes/web.php`, the
   Blade shell, the Vue component in `Components.js`, the sidebar entry and its permission slug.
   Read the module's handoffs (`handoffs/<Module>/`) - they often describe every bloc.
2. `explore` each page/tab. Read the viewport screenshot and the outline JSON (headings, tabs,
   buttons, badges, tables, fields - each with a selector).
3. Identify workflows, not buttons: what question does a user come here to answer, what do they do
   next? Rank by business value for the requested audience.
4. Note what each bloc needs to look good on screen (data present, statuses varied). If the demo
   record is too empty to show a bloc, say so at checkpoint 1 rather than skip silently.

## Demo data

- Ask for (or find, read-only) a record that shows the blocs with realistic, varied data.
- Local `dev_test` tiers are real clients: plan blurring (`privacy.maskTexts` with the names seen,
  `maskSelectors` for identity fields) and verify it on check screenshots.
- Never create or modify records to "improve" the demo without explicit approval.

## analysis/understanding.md

```markdown
# <title>
## Ce que fait la fonctionnalité
## Pour qui (rôles, permissions)
## Où (navigation, URLs)
## Lecture du public et du contexte
## Workflows retenus et pourquoi
## Données de démo utilisées
## Incertitudes / incohérences
```
