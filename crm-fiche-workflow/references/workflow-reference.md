# Workflow Reference Tables

Lookup tables for the CRM fiche workflow. Read this file when you need to find a specific mutation name, backend controller method, or branche-specific behavior.

---

## Mutations Reference

### Tab Gate Setters
```javascript
updateInfosTab(state, payload)        → state.detailsFicheTabs.infosFicheTab = payload
updateQuestionnaireTab(state, payload) → state.detailsFicheTabs.questionnaireTab = payload
updateScoringTab(state, payload)      → state.detailsFicheTabs.scoringTab = payload
updateTarificateurTab(state, payload) → state.detailsFicheTabs.tarificateurTab = payload
updateComparateurTab(state, payload)  → state.detailsFicheTabs.comparateurTab = payload
```

### Data Setters
```javascript
updateDpp(state, payload)             → state.dpp = payload
updateDppPermis(state, payload)       → Updates only date_permis, lieu_permis, num_permis, type_permis
updateTiers(state, payload)           → state.tiers = payload
updateFiche(state, payload)           → state.fiche = payload
updateDevis(state, payload)           → state.devis = payload
updateContrats(state, payload)        → state.contrat = payload
updateBranche(state, payload)         → state.branche = payload
updateHabilitation(state, payload)    → state.habilitation = payload
updateScoringAnswers(state, payload)  → state.scoringAnswers = payload
updateTotalScoring(state, payload)    → state.totalScoring = payload
updateCompagnie(state, payload)       → state.currentCompagnie = payload
updateCompagnies(state, payload)      → state.accessedCompagnies = payload
updateAnimauxCompagnie(state, payload) → state.animauxCompagnie = payload
updateDDA(state, payload)             → state.dda = payload
```

### Auto-Specific Data Setters
```javascript
updateFicheInfractions(state, payload)  → state.infractions = payload
updateFicheSinistres(state, payload)    → state.sinistres = payload
updateFicheResiliations(state, payload) → state.resiliations = payload
updateFichePrets(state, payload)        → state.prets = payload
```

### Reset Mutations

**`resetDetailsFicheModal`** — Full reset (standard branches):
- Clears ALL 5 tab gates to `false`
- Clears: `fiche`, `devis`, `branche`, `currentCompagnie`, `habilitation`, `scoringAnswers`
- Resets `tarifier` to `true`
- Does NOT clear `dpp` or `tiers`

**`resetDetailsFicheAnimauxModal`** — Partial reset (animaux branch):
- Clears ALL 5 tab gates to `false`
- Clears: `scoringAnswers`
- Resets `tarifier` to `true`
- Does NOT clear `fiche`, `devis`, `branche`, `currentCompagnie`

---

## Backend Controllers

| Step | Controller | Key Methods |
|------|-----------|-------------|
| InfosFiche | `FicheController` | `store()`, `update()`, `show()` |
| Tiers/DPP | `TiersController` | `store()`, `update()` |
| Questionnaire (DDA) | `POST /answers` | Stores DDA answers, returns habilitation + dda data |
| Scoring | `ScoringController` | `load()` (loads question groups), `store()` (creates question group) |
| Scoring save | `PUT /fiche/:id` | Saves `total_points`, `choix_grp_qst`, `isScoringSave` on fiche |
| Tarificateur | `TarificateurController` | `tableauGaranties()`, `tableauGarantie()` |
| Souscription | `SouscriptionController` | `souscriptionEnligne()`, uses `SouscriptionService`, `TarificateurService`, `SouscriptionEmailService` |
| Contrat | `ContratController` | `store()`, `AnnulerContrat()` |

---

## Branche-Aware Behavior Matrix

| Feature | santé | automobile | décennale | animaux | moto | multirisque-habitation | pret | obseques | ijh |
|---------|-------|-----------|-----------|---------|------|----------------------|------|----------|-----|
| Questionnaire component | `<questionnaire>` (DDA) | `<questionnaire-auto>` | `<questionnaire>` | `<questionnaire>` | `<questionnaire-auto>` | `<questionnaire-auto>` | `<questionnaire-emprunteur>` | `<questionnaire>` | `<questionnaire>` |
| Antécédents tabs | ❌ | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Vehicule fields | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| DPP permis fields | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Conducteur secondaire | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `ppe` required | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `frontalier_suisse` required | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `animal_id` required | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `capital` required (obseques) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `indimnite` required (ijh) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Date effect min | today+3 | today | today | today+3 | today | today | today+3 | today+3 | today+3 |
| Tarification params | `santeParams` | `autoParams` | `autoParams` | `santeParams` | `autoParams` | `autoParams` | `santeParams` | `santeParams` | `santeParams` |
| Budget slider hidden | ❌ | ❌ | ✅ (id=3) | ✅ (id=8) | ✅ (id=33) | ✅ (id=17) | ❌ | ❌ | ❌ |

---

## Sidebar Panel (Inside DetailsFicheModal)

The right sidebar shows:
- **Score**: `{{ totalScoring }}` — from `state.totalScoring`
- **Budget idéal**: `{{ value2 }}` — user-set ideal budget
- **Budget maximal**: slider `vue-slider` with max `maxT + 300`
- **Quick actions**: Call, Commentaires, Actions, Statuts, Propositions, E-mail, Appels Twilio
- **Commentaire fiche**: `<commentaire-fiche>` component
