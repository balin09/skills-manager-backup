# scenario.json

The single source of truth: narration, browser actions, highlights and timing all live here and
every engine reads it. Claude writes and edits it; the user only reviews it in checkpoint tables.

## Top level

```json
{
  "meta": {
    "title": "Fiche 360",
    "mode": "module | feature",
    "audience": "direction | responsables | equipes",
    "context": "paragraph given by the user",
    "language": "fr",
    "sources": { "pr": "#612", "clickup": "869...", "handoffs": ["handoffs/Fiche-360/..."], "branch": "fiche-360" }
  },
  "voice": { "voice": "fr-FR-HenriNeural", "rate": "+5%" },
  "privacy": {
    "maskPatterns": ["email", "phone", "iban"],
    "maskSelectors": [".tiers-nom", "#identite .adresse"],
    "maskTexts": ["DUPONT", "Jean Dupont"]
  },
  "steps": [ ... ]
}
```

`voice` is optional (overrides `config.voice[lang]`). French neural voices: `fr-FR-DeniseNeural`
(default), `fr-FR-HenriNeural`, `fr-FR-VivienneMultilingualNeural`, `fr-FR-RemyMultilingualNeural`.

## Step

```json
{
  "id": "bloc-recouvrement",            // kebab-case, stable: it names files and keys the cache
  "kind": "screen",                     // "card" (title slide) or "screen" (CRM recording)
  "title": "Le bloc recouvrement",
  "objective": "Show that unpaid amounts are visible without leaving the fiche",
  "navigation": { "url": "/tiers/123/fiche360", "waitFor": "#bloc-recouvrement" },
  "setup":   [ { "type": "click", "target": "text=Recouvrement", "waitFor": ".recouvrement-table" } ],
  "actions": [
    { "type": "moveTo", "target": "#bloc-recouvrement h4" },
    { "type": "highlight", "target": "#bloc-recouvrement .total", "style": "zoom", "zoom": 1.7, "duration": 4, "label": "Montant restant dû", "at": 3.5 },
    { "type": "click", "target": "button:has-text('Voir les échéances')", "waitFor": ".modal.show" }
  ],
  "narration": { "text": "..." },
  "timing": { "pause_before": 0.8, "pause_after": 1.2, "min_duration": 0 }
}
```

- `navigation.url` is mandatory for screen steps: each step replays alone from its URL, which is what
  makes re-recording one step possible. Relative to `config.baseUrl`.
- `setup` runs **off camera** before the clip starts (open a tab, expand a section). Read-only only.
- `actions` run **on camera**, in order. A `card` step has `card: { kicker, heading, subheading, bullets[] }` instead.

### Action types

| type | fields | effect |
|---|---|---|
| `moveTo` | target | curved mouse move to the element (scrolls into view if needed) |
| `hover` | target, hold (s) | move + rest, triggers hover states/tooltips |
| `click` | target, waitFor? | move, short hesitation, ripple, click; waits for spinners |
| `type` | target, text, clear? | click then type char by char at human speed |
| `press` | key | keyboard key (`Enter`, `Tab`, `Escape`) |
| `select` | target, value | point at a native `<select>` and choose a value |
| `scroll` | pixels, target? | wheel scroll (over target if given: inner scroll containers) |
| `scrollTo` | target | smooth scroll so the element is centred |
| `wait` | duration (s) | let the viewer read |
| `goto` | url, waitFor? | in-step navigation, visible |
| `highlight` | target, style, duration, label?, zoom?, pointer?, padding? | see below |

Common fields: `nth` (index when the selector matches several), `waitFor` (selector to wait for after
the action), `at` (seconds after the narration starts: the action waits until then), `mutating: true`
(changes data: needs approval + `--allow-mutating`).

Targets are Playwright selectors: CSS, `text=...`, `button:has-text("...")`. Prefer ids and stable
classes from the explore outline; avoid nth-child chains.

### Highlights

`highlight` blocks for `duration` seconds (the presenter pauses on it), then removes itself.

- `spotlight` - dims everything else, golden pulsing frame. Default.
- `outline` - frame only, page stays bright. For lighter emphasis.
- `zoom` - scales the page around the element (`zoom`, default 1.6), centred, then spotlight; zooms
  back out at the end. For small values that must be read (amounts, dates, badges).
- `label` - short caption next to the frame (≤ 6 words). `pointer: true` also moves the cursor onto it.

Highlights are entries of the same `actions` list on purpose: one ordered timeline means a zoom can
never race a click.

## Timing model

```
clip:  |pause_before|----------- narration -----------|pause_after|
             actions run from clip start; "at" is relative to narration start
```

- tts runs first; the recorder then holds the step until narration end + `pause_after`.
- If actions take longer than the narration, the clip simply runs longer (silence) and `record`
  reports the overrun: shorten the actions or lengthen the narration.
- `min_duration` forces a minimum clip length (e.g. a long table to read).

## Caching

`state.json` stores a hash of each step's inputs per engine. Changing narration text re-runs tts and
record (the duration changed) for that step only; changing a highlight re-records that step only;
`render` rebuilds only changed segments. `--force` overrides.

## Several accounts

A workflow that crosses profiles (animateur then gestionnaire) uses one saved session per account:
`produce.mjs auth animateur`, `produce.mjs auth gestionnaire` (the user logs in each time). Then set
`"account": "gestionnaire"` on a step, or `meta.account` for the default of the whole scenario.
Steps without either use the session saved by a plain `auth`. `explore` takes `--account`.

## Simulated workflows (`mocks.mjs` + `mockState`)

When filming a workflow would write data (validate, reject...), simulate it instead: put a
`mocks.mjs` in the project folder exporting `install(context, { state, account, scenario, step, log })`.
It registers Playwright routes that answer in place of the CRM: the POSTs of the workflow, and the
GETs whose answer depends on the record's state (computed from an in-memory state that the POSTs
advance). Everything else still comes from the real server. A step picks its starting point with
`"mockState": "<preset>"`, so each step stays replayable on its own. Mock routes run before the
write blocker; unknown requests must `route.fallback()`. Changing `mocks.mjs` invalidates the
recordings (its hash is in the record key). Example: `demo-productions/devis-checklist-equipes/mocks.mjs`.
Verify every simulated screen against the code paths it imitates before recording.
