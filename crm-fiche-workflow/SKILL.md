---
name: crm-fiche-workflow
description: 'CRM ECG insurance sales workflow state machine — the fiche→devis→contrat pipeline. Use this skill whenever working on the DetailsFicheModal tabs, Vuex tab gating (detailsFicheTabs), the enableTabs cascade, scoring/tarification/comparateur logic, or the data object hierarchy (DPP→Tiers→Fiche→Devis→Contrat→Branche). Also use when a tab won''t unlock, when debugging scoring save flows, when assembling tarificateur parameters (santeParams/autoParams), when adding a new step to the sales pipeline, or when tracing the souscription finalization. If you are touching any file under crmComponents/manage/tiers/profileTiers/fiches/ or the Vuex store actions/mutations related to fiche progression, invoke this skill.'
---

# CRM Fiche Workflow — Insurance Sales State Machine

Complete reference for the progressive disclosure workflow that guides insurance sales from lead capture through policy issuance. This is the core business logic of the CRM — every insurance quote passes through this pipeline.

---

## Architecture Overview

```
DPP (Personne Physique)          ← Individual person data
  ↓
Tiers (Customer)                 ← Customer entity (has one DPP)
  ↓
Fiche (Lead/opportunity)         ← Sales lead, linked to a Branche
  ↓
Devis (Quote)                    ← May have multiple per fiche
  ↓
Contrat (Policy)                 ← One per devis, the signed contract
  ↓
Branche (Product line)           ← santé / automobile / décennale / animaux-de-compagnie / moto / multirisque-habitation / pret / obseques / ijh
```

The workflow is a **6-tab wizard** inside `DetailsFicheModal.vue`, where each tab unlocks based on data-driven validation computed in Vuex actions.

---

## When to Use This Skill

Invoke this skill for any of these scenarios:

- **Debugging tab gating**: A tab won't unlock, a gate stays closed, or a tab is disabled when it shouldn't be. Check the `etat` validation functions and the `enableTabs` cascade.
- **Working on the fiche→devis→contrat lifecycle**: Any code that touches DPP, Tiers, Fiche, Devis, Contrat, or Branche in the context of the sales workflow.
- **Scoring or tarification issues**: Scoring won't save, `total_points` not propagating, tarificateur parameters assembling incorrectly, or `santeParams`/`autoParams` returning empty objects.
- **Adding a new step to the pipeline**: Follow the 11-step checklist in "Adding a New Workflow Step."
- **Understanding branche-specific behavior**: Different product lines (auto, santé, animaux, etc.) have different questionnaire components, validation rules, and tarification params — use the Branche-Aware Behavior Matrix.
- **EventBus navigation problems**: Tabs not auto-advancing, `changeStep` events not firing, or listeners piling up.
- **Profile/permission gating**: Understanding why `profil_id == 8` or `profil_id == 12` checks exist and where they apply.

## Prerequisites

Before using this skill, you should be familiar with:

- **Vue.js 2** and **Vuex** state management patterns (mutations, actions, getters)
- The project's file structure: `resources/assets/crmStore/` (Vuex), `resources/assets/crmComponents/manage/tiers/profileTiers/fiches/` (components)
- The **multi-tenant database** architecture (base mère vs. tenant via `mysql2` connection)
- The **Hashids** obfuscation pattern — raw integer IDs are never exposed in URLs

---

## The 6-Tab Wizard (DetailsFicheModal)

The main orchestrator component is:
```
resources/assets/crmComponents/manage/tiers/profileTiers/fiches/detailsFiche/DetailsFicheModal.vue
```

### Tab Structure

| # | Tab ID | Label | Component | Gate Getter |
|---|--------|-------|-----------|-------------|
| 1 | `#infos` | Informations fiche | `<infos-fiche>` | Always visible |
| 2 | `#questionnaire` | Questionnaire | `<questionnaire-auto>` (auto) or `<questionnaire>` (others) | `questionnaire` |
| 2b | `#antecedents` | Antécédents | `<antecedentAssurances>` | `questionnaire` + auto only |
| 2c | `#resiliations` | Résiliations | `<resiliations>` | `questionnaire` + auto only |
| 2d | `#sinistres` | Sinistres | `<sinistres>` | `questionnaire` + auto only |
| 2e | `#infractions` | Infractions | `<infractions>` | `questionnaire` + auto only |
| 2f | `#prets` | Prêts | `<prets>` | `questionnaire` + pret only |
| 3 | `#scoring` | Scoring | `<scoring-fiche>` | `scoring` |
| 4 | `#tarificateur` | Tarificateur | `<list-tarifs>` | `tarificateur` |
| 5 | `#comparateur` | Comparateur | `<comparateur-fiche>` | `comparateur` |
| 6 | `#questionnaireMultidetention` | Multidetention | `<questionnaire-multidetention>` | `questionnaire` |
| 7 | `#souscription` | Souscription | `<souscription>` | `souscription` + `profil_id == 12` |

### Profile-Based Access Control

Tabs are disabled for `profil_id == 8` (gestionnaire):
```html
<li :class="{ 'a_disabled': !questionnaire || user.profil_id == 8 }">
```

Souscription is restricted to `profil_id == 12` (conseiller/souscripteur):
```html
<li v-if="user.profil_id == 12" :class="{ 'a_disabled': !souscription || user.profil_id == 8 }">
```

---

## Vuex State Machine: 5 Boolean Gates

Located in `resources/assets/crmStore/store.js`:

```javascript
state: {
    detailsFicheTabs: {
        infosFicheTab: false,       // Gate 1: Personal info validated
        questionnaireTab: false,    // Gate 2: Questionnaire completed
        scoringTab: false,          // Gate 3: Scoring saved (total_points set)
        tarificateurTab: false,     // Gate 4: Tarification results available
        comparateurTab: false,      // Gate 5: Comparison ready
    },
}
```

### How Gates Get Set — The enableTabs Cascade

The cascade is triggered in `DetailsFicheModal.vue` mounted hook:
```javascript
mounted() {
    this.$store.dispatch('enableTabs')
}
```

The `enableTabs` action in `actions.js` orchestrates the cascade:

```javascript
enableTabs({ dispatch, commit, state }, payload) {
    if (_.isEmpty(state.fiche)) return

    dispatch('enableQuestionnaire').then(() => {
        dispatch('enableTarificateur')
    })
},
```

### Data-Driven Validation via `etat` Computed Properties

The `etat` object (defined at the top of `actions.js`) contains computed validation functions that determine whether each gate should open. These are NOT simple boolean checks — they validate actual data completeness.

#### `etat.informationsPersonnelle(state)` — Gate 1 (InfosFiche)

This is the most complex validation. It branches by `branche.slug`:

**For automobile/moto/decennale/multirisque-habitation/pret:**
```javascript
state.dpp.nom && state.dpp.prenom && state.dpp.sexe && state.dpp.civilite &&
state.dpp.date_naissance && state.dpp.situation &&
state.fiche.type_num_tel && state.fiche.email_envoi && state.tiers.country_id
```

**For animaux-de-compagnie:**
```javascript
state.dpp.nom && state.dpp.prenom &&
state.fiche.type_num_tel && state.tiers.ville && state.tiers.code_postal &&
state.fiche.email_envoi && state.fiche.animal_id && state.tiers.country_id
```

**For santé (default branch):**
```javascript
state.dpp.nom && state.dpp.prenom && state.dpp.regime_id &&
state.dpp.sexe && state.dpp.profession_id && state.dpp.civilite &&
state.dpp.date_naissance && state.dpp.situation &&
state.dpp.ppe !== null &&                    // santé only
state.dpp.frontalier_suisse !== null &&      // santé only
state.fiche.type_num_tel && state.fiche.email_envoi && state.tiers.country_id &&
// + conjoint info if present
// + enfants info if present
```

#### `etat.fiche(state)` — Date Effect Validation

```javascript
let min_date = moment().startOf('month').format('YYYY-MM-DD')
let max_date = moment(moment().add(1, 'years')).format('YYYY-MM-DD')
// date_effet must be within [start of current month, +1 year]
// Special: obseques requires capital, ijh requires indimnite
```

#### `etat.isDateEffetValid(state)` — Date Effect Future Check

```javascript
// For auto/moto/decennale/multirisque-habitation: date_effet >= today
// For others: date_effet >= today + 3 days
```

#### `etat.informationsAuto(state)` — Auto-Specific Validation

Only checked when `branche.slug == 'automobile'`:
```javascript
state.dpp.date_permis && state.dpp.lieu_permis && state.dpp.num_permis &&
state.fiche.type_permis_id && state.fiche.vehicule_id && state.dpp.type_permis
```

### The enableQuestionnaire Action

```javascript
enableQuestionnaire({ dispatch, commit, state }) {
    let informationsPersonnelle = etat.informationsPersonnelle(state);
    let fiche = etat.fiche(state);
    let informationsAuto = state.branche.slug == 'automobile' ? etat.informationsAuto(state) : true

    if (informationsPersonnelle && fiche && informationsAuto && etat.isDateEffetValid(state)) {
        commit('updateInfosTab', true)
    } else {
        commit('updateInfosTab', false)
    }
},
```

### The enableTarificateur Action (Scoring Gate)

```javascript
enableTarificateur({ dispatch, commit, state }) {
    if (state.fiche.total_points) {  // scoring was saved
        commit('updateScoringTab', true)
    } else {
        commit('updateScoringTab', false)
    }
},
```

### The enableComparateur Action

```javascript
enableComparateur({ commit, state }, payload) {
    commit('updateTarificateurTab', payload)
},
```

---

## Vuex Getters: Derived Tab Eligibility

```javascript
getters: {
    // Tab 2 unlocked: infosFicheTab is true
    questionnaire: (state) => state.detailsFicheTabs.infosFicheTab,

    // Tab 3 unlocked: infosFicheTab + questionnaireTab
    scoring: (state) => state.detailsFicheTabs.infosFicheTab
        && state.detailsFicheTabs.questionnaireTab,

    // Tab 4 unlocked: infosFicheTab + questionnaireTab + scoringTab
    tarificateur: (state) => state.detailsFicheTabs.questionnaireTab
        && state.detailsFicheTabs.scoringTab
        && state.detailsFicheTabs.infosFicheTab,

    // Tab 5 unlocked: all 4 previous + tarificateurTab
    comparateur: (state) => state.detailsFicheTabs.questionnaireTab
        && state.detailsFicheTabs.scoringTab
        && state.detailsFicheTabs.tarificateurTab
        && state.detailsFicheTabs.infosFicheTab,

    // Tab 7 unlocked: all 5 gates open
    souscription: (state) => state.detailsFicheTabs.questionnaireTab
        && state.detailsFicheTabs.scoringTab
        && state.detailsFicheTabs.tarificateurTab
        && state.detailsFicheTabs.infosFicheTab
        && state.detailsFicheTabs.comparateurTab,
}
```

### Tarification Parameter Getters

The `tarificationParams` getter routes to the correct parameter builder:

```javascript
tarificationParams: (state, getters) => {
    if (['automobile', 'decennale', 'multirisque-habitation', 'moto'].includes(state.branche.slug)) {
        return getters.autoParams
    } else {
        return getters.santeParams
    }
}
```

**`santeParams`** builds: courtier credentials, action URL, active gammes, tarification URL, hash_fiche, civilite, dateEffet, regimeId, profession, codePostal, enfantsData, habilitation, situationFamiliale, cotisation, dureeCotisation, animauxCompagnie (for animaux branch), dda answers, majeurProtege, rapatriement options.

**`autoParams`** builds: vehicule data (immatriculation, marque, modele, energie, puissance, version, type, mode_acquisition, date_achat, etc.), conducteurPrincipal data (bonus_malus, resiliations, sinistres, infractions, antecedentsAssurances, lienAvecSouscripteur), conducteurSecondaire data, courtier credentials, action URL, active gammes, tarification URL.

---

## Tab Navigation via EventBus

Tabs are navigated programmatically via EventBus events:

```javascript
// From any component:
EventBus.$emit('changeStep', '#tarificateur');

// DetailsFicheModal listens:
EventBus.$on('changeStep', this.changeCurrentTab);
```

The `changeCurrentTab` method handles tab switching and triggers re-evaluation:

```javascript
changeCurrentTab(target) {
    this.currentTab = target;
    // Tab-specific logic runs here (e.g., tarification on entering #tarificateur)
}
```

### Common Navigation Triggers

| From | To | Trigger |
|------|----|---------|
| Questionnaire complete | `#scoring` | `EventBus.$emit('changeStep', '#scoring')` in Questionnaire.vue |
| Scoring saved | `#tarificateur` | `EventBus.$emit('changeStep', '#tarificateur')` in ScoringFiche.vue after `PUT /fiche/:id` |
| Tarifs selected | `#comparateur` | `EventBus.$on('selectedTarifs', ...)` → `$('#comp')[0].click()` |
| Souscription ready | `#souscription` | `EventBus.$on('souscriptionParConseiller', ...)` → `$('#souscriptionTab')[0].click()` |

---

## Scoring Save Flow

In `ScoringFiche.vue`, `updateScoringFiche()` assembles the save payload and sends `PUT /fiche/:id` with `isScoringSave: true`. Key flow:

1. **Pre-save validation**: If `contrat_tempo == 'temporaire'`, the picked answer group must be id 20 ("Couverture Temporaire"). Otherwise SweetAlert blocks the save.
2. **Payload**: `{ total, fiche, date_effet, choix_grp_qst, isScoringSave: true }` — `total` is the computed score for the selected answer group.
3. **On success**: Commits `updateFiche` (response data), `updateTotalScoring`, `updateScoringAnswers`, dispatches `enableTarificateur(true)`, then emits `changeStep` to `#tarificateur`.

The critical gate field is `fiche.total_points` — when set to a non-zero value in the PUT response, `enableTarificateur` opens the scoring gate.

---

## Questionnaire Component Switching

The questionnaire tab switches components by `branche.slug`:
- **`automobile` / `moto`**: `<questionnaire-auto>`
- **`pret`**: `<questionnaire-emprunteur>`
- **All others** (santé, animaux, décennale, etc.): `<questionnaire>` (DDA — Déclaration de Santé)

All branches respect `reloadComponent` flag (forces re-creation when `true`). DDA questionnaire handles: multi-step `displayQ()`/`nextQuestion()`, ACS eligibility via `compagnieHasAcsSur()`, habilitation (1=ACS, 3=standard), `POST /answers` for storage, and `enableScoring` dispatch after save.

---

## Data Object Hierarchy in Vuex State

Core objects in `state` (see `resources/assets/crmStore/store.js` for full definitions):

| State Key | Backend Model | Holds |
|-----------|-------------|-------|
| `dpp` | `App\Dpps` | Person data (nom, prenom, date_naissance, regime_id, profession_id, ppe, frontalier_suisse, permis fields) |
| `tiers` | `App\Tiers` | Customer (email, portable, ville, code_postal, country_id, famille[] with conjoint/enfants) |
| `fiche` | `App\Fiche` | Lead (date_effet, total_points, type_permis_id, vehicule_id, contrat_tempo, animal_id, capital, indimnite) |
| `devis` | `App\Devis` | Quote (formule JSON, tarif_total, garantie_id) |
| `contrat` | `App\Contrat` | Policy (num_police, statut_id) |
| `branche` | `App\Branche` | Product line (slug, libelle, id) |

Other key state fields: `currentCompagnie`, `accessedCompagnies`, `habilitation` (1=ACS, 3=standard), `scoringAnswers`, `totalScoring`, `sinistres[]`, `infractions[]`, `resiliations[]`, `antecedentsAssurances[]`, `animauxCompagnie`, `dda`.

---

## Mutations Reference

All Vuex mutations that manage the workflow state. For the full table of gate setters, data setters, auto-specific setters, and reset mutations, see `references/workflow-reference.md`. Key points:

- **Gate setters**: `updateInfosTab`, `updateQuestionnaireTab`, `updateScoringTab`, `updateTarificateurTab`, `updateComparateurTab` — each sets its corresponding boolean in `state.detailsFicheTabs`
- **Two reset mutations exist**: `resetDetailsFicheModal` (standard branches) and `resetDetailsFicheAnimauxModal` (animaux branch). Both clear all 5 tab gates and reset `tarifier` to `true`. Any new gate MUST be added to BOTH.
- **`updateFiche`** is the critical mutation for scoring — it sets `state.fiche` from the `PUT /fiche/:id` response, which must include `total_points` for the scoring gate to open.

---

## Backend Controllers

See `references/workflow-reference.md` for the full controller-to-step mapping. The critical endpoints:
- `FicheController::update()` handles scoring save when `isScoringSave: true` is sent
- `TarificateurController::tableauGaranties()` powers the tarificateur tab
- `SouscriptionController::souscriptionEnligne()` orchestrates final policy issuance

---

## Branche-Aware Behavior Matrix

See `references/workflow-reference.md` for the complete 9-branche × 13-feature matrix. Key takeaways:
- **Auto/moto** use `<questionnaire-auto>`, `autoParams`, and have extra sub-tabs (sinistres, infractions, etc.)
- **Santé** uses the DDA `<questionnaire>`, `santeParams`, and requires `ppe`, `frontalier_suisse`, and conjoint/enfant validation
- **Animaux** requires `animal_id` and uses `santeParams`
- **Date effect minimum** varies: `today` for auto/moto/decennale/MRH vs `today+3` for others

---

## Sidebar Panel

Inside `DetailsFicheModal`, the right sidebar displays scoring (`totalScoring`), budget sliders, quick actions, and `<commentaire-fiche>`. See `references/workflow-reference.md` for full details.

---

## Troubleshooting

Quick symptom→solution pairs for common runtime issues:

| Symptom | Most Likely Cause | Fix |
|---------|------------------|-----|
| Tab won't unlock but data looks complete | `etat` validation missing a required field for this branche | Check `etat.informationsPersonnelle(state)` in `actions.js` — trace each `&&` condition against current `state` values |
| Scoring saves but gate stays closed | `total_points` is `0` or `null` in the PUT response | Verify the `PUT /fiche/:id` endpoint returns `total_points`, and `commit('updateFiche', response.data)` runs after |
| Tarificateur produces no results | `santeParams`/`autoParams` returned `{}` because `state.fiche`, `state.tiers`, or `state.currentCompagnie` is empty | Log `state.fiche`, `state.tiers`, `state.currentCompagnie` before entering the tarificateur tab |
| `EventBus.$emit('changeStep', ...)` does nothing | The modal may not be mounted, or the listener was registered after the emit | Ensure `DetailsFicheModal` is mounted before emitting; use `$nextTick` if emitting immediately after a state change |
| Questionnaire component doesn't render | `reloadComponent` is `true` (forces re-creation) or `v-if` branche condition doesn't match | Check `reloadComponent` flag and `br.slug` value |
| Double save on scoring | EventBus listener fired twice (listener leak) | See Gotcha #7 — duplicate `$on` registrations; add a guard flag or check if listener already exists |
| DDA questionnaire shows wrong questions | `compagnieHasAcsSur()` returned unexpected value or habilitation level is wrong | Check `state.habilitation` (1=ACS, 3=standard) and which compagnie is active |
| Souscription tab not visible | `profil_id` is not `12` or one of the 5 prerequisite gates is `false` | Verify `user.profil_id == 12` AND all 5 gate getters return `true` |
| State not updating after mutation commit | Direct state mutation instead of using `commit()` | See Gotcha #4 — always use `commit('mutationName', value)` |
| Auto-advance to next tab doesn't happen | `EventBus.$emit('changeStep', ...)` missing or called before async operation completes | Ensure emit is inside `.then()` callback of the save operation |

---

## Adding a New Workflow Step

1. Add a new boolean gate to `state.detailsFicheTabs` in `store.js`
2. Add a mutation to set it (`updateNewTab`)
3. Add a getter that checks prerequisite gates
4. Create Vue component in `resources/assets/crmComponents/manage/tiers/profileTiers/fiches/detailsFiche/{domain}/`
5. Add `<li>` tab entry in `DetailsFicheModal.vue` with `:class="{ 'a_disabled': !newGetter || user.profil_id == 8 }"`
6. Add `<div class="tab-pane">` with the component inside the tab-content
7. Create or extend backend controller/service for the step's logic
8. Wire the mutation commit when the step is completed (typically after an API call)
9. Add `EventBus.$emit('changeStep', '#newTab')` for auto-advance from the previous step
10. Update BOTH `resetDetailsFicheModal` AND `resetDetailsFicheAnimauxModal` to clear the new gate
11. If branche-specific, add `v-if="br.slug == '...'"` on the tab `<li>`

---

## Gotchas

These are the most common mistakes that break the workflow. Read these before making changes — they represent lessons learned from real production bugs.

### 1. Forgetting to Reset Gates Causes Cross-Fiche Data Leaks

**Never add a new gate without updating BOTH reset mutations.** If `resetDetailsFicheModal` doesn't clear your gate, stale `true` values from the previous fiche will leak into the next one, causing tabs to appear unlocked when they shouldn't be. There are TWO reset mutations — `resetDetailsFicheModal` (standard branches) and `resetDetailsFicheAnimauxModal` (animaux branch) — and missing either one creates a bug that only manifests when switching between specific branche types.

### 2. Gate Order Is Linear — Don't Skip

Getters form a dependency chain: each getter requires ALL previous gates to be `true`. If you make a step optional for a branche, you cannot simply skip the gate — you must set it to `true` automatically in the `enable*` action for that branche. Otherwise downstream tabs will never unlock even if their own data is complete.

### 3. Branche Mismatches Leak UI Across Product Lines

A santé tab MUST NOT render on an automobile fiche, and vice versa. **Always gate BOTH the `<li>` tab entry AND the `<div class="tab-pane">` with `v-if="br.slug == '...'"`.** If you gate only the tab-pane, the `<li>` still appears but clicking it shows nothing. If you gate only the `<li>`, keyboard navigation or programmatic `changeStep` events can still reach the unguarded tab-pane. Gate both.

### 4. Direct State Mutation Breaks Vuex Reactivity

**Never set `state.detailsFicheTabs.*` directly outside a mutation.** Vuex's reactivity system depends on mutations to track state changes. A direct assignment (`state.detailsFicheTabs.infosFicheTab = true`) will update the value but won't trigger reactive re-renders, so the UI won't reflect the change. Always use `commit('updateInfosTab', true)`.

### 5. `total_points` Is the Single Source of Truth for the Scoring Gate

The `enableTarificateur` action checks ONLY `state.fiche.total_points` — nothing else. If `total_points` is `0`, `null`, or `undefined`, the scoring gate stays closed regardless of what the user did in the UI. When debugging "scoring saved but gate won't open," verify: (a) the `PUT /fiche/:id` response payload includes `total_points` with a non-zero value, and (b) `commit('updateFiche', response.data)` was called after the response arrived. Either missing breaks the gate.

### 6. `tarifier` Flag Must Be `true` for Pricing

The tarificateur checks `state.tarifier` before running. Both reset mutations set it to `true`. **If pricing silently does nothing, `tarifier` was set to `false` somewhere and never restored.** Search for `commit('updateTarifier', false)` callers — one of them is running in a code path you didn't expect.

### 7. EventBus Listeners Accumulate — There Is No Cleanup

`DetailsFicheModal.vue` registers `EventBus.$on()` listeners in `mounted()` but **never removes them in `beforeDestroy()`**. This is a known pattern, not a bug you should "fix" — but when adding NEW listeners, be aware that each open/close cycle of the modal creates another duplicate listener. If your new listener fires multiple times, this is why. Consider whether your listener truly needs EventBus or can use a Vue prop/event instead.

### 8. Profile IDs Are Magic Numbers

`8` = gestionnaire, `12` = conseiller/souscripteur. These are hardcoded throughout the workflow. **If the profiles table is ever reseeded or restructured, every tab gate that checks `profil_id` will break silently.** When adding new profile-based logic, prefer checking permissions (e.g., `currentUser.can('souscrire')`) over hardcoding numeric IDs.

### 9. Empty `santeParams`/`autoParams` Cause Silent Tarification Failure

Both getters return `{}` when `state.fiche`, `state.tiers`, or `state.currentCompagnie` is empty. **If tarification runs but produces no results with no error message, one of these three state objects is empty.** The tarificateur doesn't validate params upfront — it sends whatever it has to the API, which may return an empty response that the UI treats as "no results available."

### 10. Santé: Missing Child/Conjoint Data Blocks the Entire Workflow

For santé fiches, `etat.informationsPersonnelle` recursively validates conjoint AND enfant data. **A single missing `date_naissance` on any ayant-droit child blocks the infos gate for the entire fiche.** The validation doesn't distinguish between "no children" and "children with missing data" — both are treated as incomplete. If the infos tab won't unlock on a santé fiche and all DPP fields are filled, check `state.tiers.famille[]` for incomplete entries.

---

## References

Key files in the codebase that this skill references:

| File | Role |
|------|------|
| `resources/assets/crmStore/store.js` | Vuex state definition (`detailsFicheTabs`, all state fields) |
| `resources/assets/crmStore/actions.js` | `enableTabs`, `enableQuestionnaire`, `enableTarificateur`, `etat` validators |
| `resources/assets/crmStore/mutations.js` | All `update*` and `reset*` mutations |
| `resources/assets/crmComponents/manage/tiers/profileTiers/fiches/detailsFiche/DetailsFicheModal.vue` | Main orchestrator — tab rendering, EventBus listeners, `changeCurrentTab` |
| `resources/assets/crmComponents/manage/tiers/profileTiers/fiches/detailsFiche/scoring/ScoringFiche.vue` | Scoring UI — `updateScoringFiche()`, score calculation, auto-advance |
| `resources/assets/crmComponents/manage/tiers/profileTiers/fiches/detailsFiche/questionnaire/Questionnaire.vue` | DDA health questionnaire — `displayQ()`, `nextQuestion()`, ACS check |
| `resources/assets/crmComponents/manage/tiers/profileTiers/fiches/detailsFiche/tarificateur/ListTarifs.vue` | Tarificateur tariff display and selection |
| `app/Http/Controllers/FicheController.php` | Backend: fiche CRUD, scoring save via `update()` |
| `app/Http/Controllers/TarificateurController.php` | Backend: `tableauGaranties()`, `tableauGarantie()` |
| `app/Http/Controllers/SouscriptionController.php` | Backend: `souscriptionEnligne()`, uses `SouscriptionService` |

**Related skills**: `crm-tenant-database` (multi-tenant DB routing), `ecg-crm-guide` (general project conventions), `portefeuille-pipeline` (bulk contract operations — the post-souscription side).

**Related instruction files**: `vue.instructions.md` (Vue 2 patterns, no optional chaining in templates), `php-symfony.instructions.md` (Laravel conventions).
