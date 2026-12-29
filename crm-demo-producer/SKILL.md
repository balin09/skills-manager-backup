---
name: crm-demo-producer
description: Produce a narrated, professionally edited product demo video of a CRMECG feature or module - discovery, scenario, human-like Playwright recording, highlights/zoom, edge-tts French narration, FFmpeg montage. Use when the user asks for a demo video, a présentation vidéo, a walkthrough video or a "vidéo de démo" of a CRM feature (from a PR + handoffs + ClickUp task) or of an existing module (Fiche 360, réclamations, recouvrement...). Not for automated testing or bug hunting.
argument-hint: <sujet> --public direction|responsables|equipes --contexte "..." [--fiche url|id] [--pr n] [--clickup id] [--langue fr|en] [--voix nom] [--ecriture]
---

# CRM demo video producer

Turns a feature (PR + handoffs + ClickUp) or an existing module name into a narrated demo video.
This is presentation work, not testing: every step must serve a viewer, not exercise the code.

## Inputs (ask for any that are missing before starting)

| Parameter | Required | Values / meaning |
|---|---|---|
| **sujet** | yes | Mode A: PR url/number (+ ClickUp task, + test branch, default `origin/test`). Mode B: a module name. |
| **public** | yes | `direction`, `responsables` or `equipes`. Drives what is shown, depth, vocabulary and length. See `references/production-guidelines.md` § Audiences. |
| **contexte** | yes | A paragraph from the user stating the scope: why this video, what must be shown or left out, which situation to tell. It overrides the audience defaults. |
| langue | no | `fr` (default) or `en`. |
| fiche/données de démo | no | Ids of demo records to use. Ask if the module needs a record. |

### Command-line syntax

The user passes everything on the invocation line, like a shell command:

```
/crm-demo-producer <sujet> --public <direction|responsables|equipes> --contexte "<paragraphe>" [options]
```

| Option | Alias | Meaning |
|---|---|---|
| `<sujet>` | (first words before any `--`) | Module name (Mode B), or omitted when `--pr` is given (Mode A). |
| `--public` | `-p` | Audience. Accept `équipes`/`equipe`, `responsable`, any case. |
| `--contexte` | `-c` | Scope paragraph, in quotes. Unquoted text runs until the next `--option`. |
| `--fiche` | `-f` | Demo record: a CRM URL or id (tiers, devis, contrat...). Several allowed, comma-separated. |
| `--pr` | | PR number or URL → Mode A. `--base` overrides the test branch (`origin/test`). |
| `--clickup` | | ClickUp task id or URL. |
| `--langue` | `-l` | `fr` (default) or `en`. |
| `--voix` | `-v` | edge-tts voice, e.g. `fr-FR-HenriNeural`. |
| `--slug` | | Project folder name; default `<sujet>-<public>` in kebab-case. |
| `--ecriture` | | The user approves filming actions that write data (validate, reject, save...) **on demo records only**. Still list them at checkpoint 2; record with `--allow-mutating`. |

Examples:

```
/crm-demo-producer fiche 360 --public direction --contexte "Valoriser l'impact, montrer la configuration" --fiche http://crmecg.test/tiers/GyWPnZ7XLWwd3gp
/crm-demo-producer -p equipes -c "Circuit animateur puis gestionnaire, avec un rejet" --pr 612 --clickup 869abc123 --ecriture
```

Parse the arguments first. Echo back one line with what was understood (sujet, public, contexte,
fiche, mode). Ask **only** for required values still missing, in a single message; never re-ask
what the line gave. If a value is invalid (unknown public), say which and the accepted values.

Store them in `scenario.json` → `meta.audience`, `meta.context`, `meta.language`, `meta.sources`.
**The skill decides which blocs/workflows to show** from public + contexte + what the module really
offers, and justifies that choice at checkpoint 2.

## Running the engine

All commands run from the project copy of the skill (it stores the saved CRM login) with Node 18+:

```bash
NODE=node
export MSYS_NO_PATHCONV=1   # else Git Bash rewrites "/tiers/..." into a Windows path
cd /d/CRM-All/CRMECG-Git-testtest/.claude/skills/crm-demo-producer && "$NODE" scripts/produce.mjs <command> <project> [options]
```

Workflows crossing profiles use one saved session per account: `auth animateur`, `auth gestionnaire`,
then `account` on each step (`references/scenario-schema.md`).

The demo account's profile decides what can be filmed: configuration screens and records outside
the user's perimeter answer 401/403. Check the logged-in profile (top-right of `/dashboard`) before
blaming selectors.

`help` lists commands. Projects live in `config.productionsRoot` (`D:/CRM-All/demo-productions/<slug>`,
outside the repo). Slug = `<module>-<audience>`, e.g. `fiche-360-direction`.

## Workflow

1. **Login** - if `.auth/storage-state.json` is missing or a command reports an expired session, run
   `auth`: a window opens and *the user* logs in with the demo account. Never type a password.
2. **Discover** - `references/discovery.md` (Mode A: PR/handoffs/ClickUp; Mode B: exploration).
   `init <slug>`, then `explore <slug> <url>` on each relevant page; read the screenshots and outlines
   in `analysis/pages/`. Write `analysis/understanding.md`.
3. **Checkpoint 1 - understanding.** Show the user, briefly: what the feature/module does, for whom,
   how you read *public* and *contexte*, what you could not verify (doc vs code vs app disagreements).
   Wait for confirmation.
4. **Write `scenario.json`** yourself (schema: `references/scenario-schema.md`). The user never edits
   it. Run `validate`, then `check` (dry run: every selector found, end-state screenshots in
   `analysis/check/` - look at them).
5. **Checkpoint 2 - scenario.** Present a table: step, what is shown, why for this audience, narration
   text, estimated duration (`status`). Apply requested changes to the JSON and re-present.
   Narration is reviewed here (checkpoint 4 is merged in, so audio is produced once).
6. **Produce** - `tts` → `record` → `render` (or `all`). The video is timed on the narration: tts
   always runs before record.
7. **Checkpoint 3 - recording review.** Extract one frame per step (ffmpeg `-ss` on
   `intermediate/seg-<id>.mp4`), look at them, report overruns and blocked writes from the record
   output. Fix and re-record only the affected steps (`--steps a,b`).
8. **Checkpoint 5 - final video.** Give the path `output/<slug>.mp4` and its duration. On change
   requests, edit the JSON and re-run `all`: unchanged steps are reused (state.json hashes).

## Hard rules

- **Data safety.** Writes (POST/PUT/PATCH/DELETE) are blocked by default during explore/check/record.
  To show a workflow that writes, prefer a **simulation** (project `mocks.mjs`, step `mockState`;
  see `references/scenario-schema.md`) over real writes.
  An action that changes data must carry `"mutating": true` and needs the user's explicit approval
  before `--allow-mutating`. In local, `dev_test` tiers are real clients and mails really leave:
  never trigger a mail, SMS or notification, never start a queue worker.
- **Privacy.** Emails, phones and IBANs are blurred automatically. Add the client names and any other
  identifying values you see during exploration to `privacy.maskTexts` / `privacy.maskSelectors`,
  then verify the blur on the check screenshots. Narration text is sent to Microsoft (edge-tts):
  it must never contain a client name, police number or amount from real data.
- **Hosts.** Only `config.allowedHosts` (localhost). Never record production.
- **Truth.** Narrate only behaviour seen in the app or confirmed by code/docs. Say what is uncertain
  at checkpoint 1 instead of narrating it.
- **No new dependency** without asking; never touch the CRM's own package.json.

## References

- `references/discovery.md` - Mode A / Mode B discovery and what to extract.
- `references/scenario-schema.md` - scenario.json fields, actions, timing model.
- `references/production-guidelines.md` - audiences, storytelling, narration writing, highlights, pacing.
