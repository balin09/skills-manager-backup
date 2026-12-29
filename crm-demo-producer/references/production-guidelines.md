# Production guidelines

## Audiences

The *public* parameter sets defaults; the *contexte* paragraph overrides them.

| | direction | responsables | equipes |
|---|---|---|---|
| Question answered | Why does it matter for the business? | How do I supervise and act with it? | How do I use it in my day? |
| What to show | The result screens: synthesis, KPIs, alerts, risk visible at a glance | Supervision views, filters by team/site, alerts to act on, configuration they own | The full daily workflow, step by step, where to click, what each status means |
| Depth | 1 view per idea, few clicks | Key actions + what they control | Every useful action, including form input |
| Vocabulary | pilotage, conformité, rétention, gain de temps, risque | suivi, priorisation, équipe, délais, contrôle | concrete UI words: "cliquez sur", "l'onglet", "le badge rouge" |
| Narration | outcome first, then proof on screen | situation → action → result | instruction → action → what you see |
| Target length | 1:30 - 2:30 | 2:30 - 4:00 | 3:00 - 6:00 |
| Highlights | few, on business figures (zoom) | alerts, statuses, filters | buttons before clicking, results after |

Example, Fiche 360: *direction* sees identity + contracts summary + recouvrement + alerts as "the
whole client relationship on one screen"; *equipes* see how to read each bloc, open a contract,
follow the timeline, and act from the fiche.

## Story structure

1. **Card intro** (≤ 15 s): the problem the feature solves, in the audience's terms.
2. **Context shot**: where we are in the CRM, one sentence.
3. **2-5 workflows**, each 1-4 steps: situation → action → visible result.
4. **Card outro** (≤ 15 s): 2-3 benefits recap, no new information.

One idea per step. A step that says "and also..." is two steps.

## Narration writing

- Spoken French, "vous", present tense, sentences under ~20 words. 2-4 sentences per step.
- Say *why* before *what*: "Pour savoir si le client a des impayés, inutile de changer d'écran : le
  bloc recouvrement les affiche directement."
- Name only what is on screen when it is said. Use `at` on actions to land the highlight on the
  sentence that talks about it.
- Write numbers and acronyms as they must be heard: "trois cent soixante", "S.A.V.", "le premier janvier".
- Never real client names, police numbers or amounts (narration goes to an online TTS); speak of
  "le client", "ce contrat", "le montant restant dû".
- No filler ("comme vous pouvez le voir"), no technical words (API, composant, requête) except for a
  technical audience the contexte asks for.
- ~2.6 words per second: a 10 s step holds ~25 words.

## Highlights and pacing

- Every highlight answers "what must the viewer read or notice now?". Max one per sentence.
- Zoom for small text that carries the message (amounts, dates, badges); spotlight for a bloc;
  outline for a button about to be clicked.
- Reading time: ~0.4 s per word shown + 1 s, minimum 2.5 s; tables: 3-6 s.
- Mouse: move to what is being talked about, then rest; no wandering. Pause before an important click.
- Cut waiting: anything that loads goes in `setup` (off camera) when it is not the point.
- Fixed viewport 1920x1080. Text under ~12 px on screen is unreadable in the video: zoom it.

## Quality check before delivering

- Frame per step: nothing sensitive readable, no spinner, no error toast, highlight on target.
- `status`: total length inside the audience range; no step with overrun > 1 s.
- Listen for mispronounced words; fix them with phonetic spelling in `narration.text`.
