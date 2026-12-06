---
name: crmecg-clickup-test-actions
description: "Use this skill whenever the user asks to generate, format, extract, or prepare a concise test action list, QA checklist, or ClickUp test document for any CRMECG module, feature, or service. Enforces exhaustive multi-layer codebase inspection, zero missing actions, and a standardized French-language ClickUp task/subtask hierarchy with exactly one general checkable item per action."
---

# ClickUp Test Actions Generator — CRMECG

This skill defines the canonical standard for generating **exhaustive, concise, actionable test action lists formatted specifically for ClickUp** across any module in the CRMECG application.

---

## 1. Non-Negotiable Core Mandates

### 🚨 MANDATE 1: Exhaustive Codebase Deep-Scan (Lookup ALL Module Code)
Before writing a single test item, you **MUST** exhaustively inspect and map out the entire codebase surface of the target module across all layers:
1. **Routes (`routes/web.php` & `routes/api.php`):** Find every route, HTTP verb (`GET`, `POST`, `PUT`, `DELETE`), parameter, and gated permission slug (`middleware('permissions:...')`).
2. **Controllers (`app/Http/Controllers/`):** Inspect all controller classes, methods, request handling, response shapes, and state transitions.
3. **Form Requests & Rules (`app/Http/Requests/` & `app/Rules/`):** Identify all validation rules, required fields, and rejection conditions.
4. **Services & Helpers (`app/Services/` & `app/Helpers/`):** Inspect all domain logic, calculation engines, and entity resolvers.
5. **Models & Pivots (`app/*.php`):** Inspect relationships, scopes, state flags, and database connection boundaries (`mysql` vs `mysql2` vs `mysqlTarificateur`).
6. **Async Jobs & Queues (`app/Jobs/`):** Inspect queue workers, task tracking models, and background execution flows.
7. **Frontend Vue Components (`resources/assets/crmComponents/[module]/`):** Systematically list and inspect **EVERY** `.vue` file — parent views, tabbed panes, tables, action toolbars, dropdowns, and **ALL modals (`*Modal.vue`)**. Check `resources/assets/Components.js` for lazy-loaded tags.
8. **Blade Mount Shells (`resources/views/`):** Identify all root blade views hosting Vue components and injected `window.trans` data.
9. **Policies & Authorization (`app/Policies/`):** Review record-level gating rules (`*Policy`).

> [!CAUTION]
> **NEVER hallucinate, assume, or extrapolate from partial inspection.** You MUST use discovery tools (`find_by_name`, `list_dir`, `grep_search`, `view_file`) to read the actual code files for the module before building the checklist.

---

### 🚨 MANDATE 2: 100% Action Coverage (ZERO Missing Actions)
- **Every single user-triggerable capability, button, switch, filter, form, modal, batch operation, async job, export, and permission gate in the code MUST have a corresponding checklist item.**
- If an action exists in a Vue component (e.g., button `@click`, form `@submit`, slide-out filter, modal trigger) or in a controller endpoint, it **must not be omitted**.
- **The Checklist Must Be 100% Complete:** A QA tester or developer following this checklist must be able to test the full module from end to end without discovering unlisted buttons, hidden actions, or forgotten endpoints.

---

### 🚨 MANDATE 3: One General Item Per Action (Strict No Scenario Sprawl)
- **DO NOT** proliferate sub-scenarios for the same action (e.g., do NOT create 5 separate bullets for green/orange/red diff severities, 10 bullets for individual invalid form inputs, or 4 bullets for different browser viewport sizes).
- **DO** write **exactly one clean, representative general action item** per distinct functional feature:
  - ❌ *Bad (Scenario Sprawl):*
    - `- [ ] Test import with invalid date`
    - `- [ ] Test import with missing phone`
    - `- [ ] Test import with duplicate email`
  - ✅ *Good (1 General Action):*
    - `- [ ] **Rejet des lignes invalides :** Vérifier l'isolation des lignes en erreur vers l'onglet des rejets avec motif détaillé (ContratIncorrect.vue)`

---

### 🚨 MANDATE 4: Language Invariant (French Only)
- All ClickUp task titles, subtask titles, and checklist item descriptions must be written in **French**, regardless of the language used in the prompt.

---

### 🚨 MANDATE 5: Codebase Anchoring & Native ClickUp Formatting
- Every checklist item must anchor to its technical implementation by including the primary Vue component (`.vue`), controller action (`Controller@method`), or route in parentheses.
- Format strictly with markdown checkboxes (`- [ ]`) and bold action verbs:
  `- [ ] **[Action clé en gras] :** [Description concise en français] ([Composant.vue / Route])`

---

## 2. Standard ClickUp Hierarchy Structure

```markdown
# 📋 Checklist ClickUp — [Nom du Module en Français] ([Module Name])

---

## 🎯 Tâche Principale : **[Nom du Module / Fonctionnalité]**

### 🔹 1. [Nom du Sous-Domaine / Vue Principale] (`[chemin/du/dossier/vue/]`)
- [ ] **[Action 1] :** [Description concise de l'action] (`[Composant.vue]`)
- [ ] **[Action 2] :** [Description concise de l'action] (`[Composant.vue]`)
- [ ] **[Action 3] :** [Description concise de l'action] (`[ActionController@method]`)

---

### 🔹 2. [Nom du Deuxième Sous-Domaine] (`[chemin/du/dossier/]`)
- [ ] **[Action 1] :** [Description concise de l'action] (`[Composant.vue]`)
- [ ] **[Action 2] :** [Description concise de l'action] (`[Composant.vue]`)
```

---

## 3. Mandatory Module Breakdown Checklist

To guarantee zero missing actions, verify that your generated checklist covers all 8 universal dimensions:

| # | Dimension | Elements to Inspect in Code & Include |
|---|---|---|
| **1** | **Annuaire / Liste & Affichage** | Index tables, pagination, sorting, KPI counter cards, multi-criteria filters, search bars, hierarchy/tree visualizers. |
| **2** | **Création / Saisie / Upload** | All create forms, upload dropzones, file parsing, header/row validations, default assignments, step modals (`*Modal.vue`). |
| **3** | **Consultation & Détail Unitaire** | Show pages, tab navigation, before/after diff viewers, detail sidebars, sub-entity listings. |
| **4** | **Actions Métier & Modifications** | Edit modals, inline edits, status switches, batch actions, entity migrations, portfolio/record reassignments. |
| **5** | **Sécurité, Identité & États** | Account activation/locking, rate-limiting unlocks, password resets (admin & self), MFA (Google 2FA), IP whitelisting. |
| **6** | **Traitements Asynchrones & Background** | Queue jobs dispatching (`ShouldQueue`), task tracking records, status polling loops, progress bars, failure rollbacks. |
| **7** | **Historique, Audit & Exports** | Activity trace logs, JSON old/new diff inspection modals, dynamic Excel/CSV/PDF exports. |
| **8** | **Permissions & Politiques RBAC** | Route middleware checks (`permissions:*`), Policy authorizations (`*Policy`), UI button visibility toggles (`currentUser.can()`). |

---

## 4. Reference Examples

### Reference A: Gestion des Utilisateurs (`Manage Users`)

```markdown
## 🎯 Tâche Principale : **Gestion des Utilisateurs (Manage Users)**

### 🔹 1. Annuaire & Recherche (`UsersList.vue`)
- [ ] **Liste des utilisateurs :** Consulter la liste paginée des utilisateurs avec leurs entités et profils (`load/users`)
- [ ] **Filtres multicritères :** Filtrer par entité (Société, Site, Équipe), profil, état (actif/inactif), IP, accès V1, compte dev
- [ ] **Recherche textuelle :** Rechercher un utilisateur par nom, prénom, email ou identifiant de connexion
- [ ] **Export annuaire :** Télécharger l'annuaire complet des utilisateurs en fichier Excel (`export-users`)
- [ ] **Arborescence :** Visualiser la structure hiérarchique de l'organisation (`/users/hierarchy`)

### 🔹 2. Création & Affectation (`CreateUserModal.vue` / `AffectProfilModal.vue`)
- [ ] **Création d'utilisateur :** Créer un nouvel utilisateur avec photo, coordonnées et profil (`POST /manage/users`)
- [ ] **Affectation d'entité :** Assigner l'utilisateur à une structure (Société, Site, Équipe ou Service Gestion)
- [ ] **Rôles par défaut :** Vérifier la synchronisation automatique des rôles et permissions associés au profil
- [ ] **Affectation rapide :** Promouvoir ou changer le profil et la structure via la modal d'affectation (`AffectProfilModal.vue`)

### 🔹 3. Profil & Modifications (`UserDetails.vue` / `EditUserModal.vue`)
- [ ] **Consultation profil :** Consulter la fiche détaillée d'un utilisateur (`manage/users/{hash}`)
- [ ] **Édition générale :** Modifier les informations personnelles, coordonnées, couleur et salaire (`PUT /manage/users/{id}`)
- [ ] **Changement d'équipe :** Transférer un conseiller vers une nouvelle équipe avec archivage de l'historique et remise à zéro des quotas
- [ ] **Transfert de portefeuille :** Transférer le portefeuille de fiches et contrats lors d'un changement d'équipe (`TransferPortefeuilModal.vue`)

### 🔹 4. Sécurité & États du Compte (`UserDetails.vue`)
- [ ] **Activation / Désactivation :** Activer ou désactiver un compte avec révocation de session et arrêt du dispatching (`changerEtatUser`)
- [ ] **Blocage d'accès :** Bloquer ou débloquer manuellement l'accès au CRM (`blockAccessUser`)
- [ ] **Déverrouillage connexion :** Déverrouiller un compte bloqué suite à des échecs répétés (`unlock_user_login`)
- [ ] **Compte de développement :** Activer ou désactiver le flag compte de test/dev (`toggleCompteDeveloppement`)
- [ ] **Accès V1 :** Activer ou bloquer l'accès à la version 1 du CRM (`blockAccessUserV1`)

### 🔹 5. Mots de Passe & Double Authentification (`MfaSetupModal.vue` / `UserMfaTab.vue`)
- [ ] **Changement admin :** Réinitialiser directement le mot de passe d'un utilisateur par un administrateur (`ChangePasswordModal.vue`)
- [ ] **Changement autonome :** Modifier son propre mot de passe avec saisie de l'ancien mot de passe (`EditPasswordModal.vue`)
- [ ] **Activation 2FA (MFA) :** Configurer et activer l'authentification Google Authenticator via QR Code (`MfaController`)
- [ ] **Désactivation 2FA :** Désactiver la double authentification pour un utilisateur

### 🔹 6. Restrictions IP & Codes Postaux (`UserIps.vue` / `UserCodePostal.vue`)
- [ ] **Restriction IP utilisateur :** Activer ou désactiver la vérification IP pour un utilisateur (`switchVerifyIp`)
- [ ] **Gestion des adresses IP :** Ajouter, modifier et supprimer des adresses IP autorisées (`IpModal.vue`)
- [ ] **Propagation IP site :** Appliquer en masse les adresses IP du site à toute une équipe (`changeIpState`)
- [ ] **Codes postaux de dispatching :** Assigner ou supprimer des codes postaux pour la distribution géographique des leads (`CodePostalModal.vue`)
- [ ] **Dispatching par CP :** Activer ou désactiver le dispatching par code postal pour le conseiller (`switchCpDispatching`)

### 🔹 7. Rôles, Quotas & Historique
- [ ] **Rôles & Permissions :** Consulter et personnaliser les rôles et permissions unitaires de l'utilisateur (`UserRoles.vue`)
- [ ] **Branches & Quotas :** Paramétrer les branches commerciales autorisées, quotas journaliers et priorités (`UserBranche.vue`)
- [ ] **Timeline d'équipe :** Consulter l'historique des changements d'équipes et dates d'intégration (`TimelinesUserEquipe.vue`)
- [ ] **Journal d'activité :** Consulter les traces d'actions et l'historique des événements de l'utilisateur (`UserHistorique.vue`)
- [ ] **CTI & Téléphonie :** Configurer les identifiants de téléphonie Aircall/Apizee (`UserTelephonyTab.vue`, `ApizeeLogins.vue`)

### 🔹 8. Permissions & Politique d'Autorisation
- [ ] **Permissions de gestion :** Vérifier les droits d'accès (`lister-utilisateur`, `ajouter-utilisateur`, `modifier-utilisateur`, `activer-utilisateur`, `export-users`)
- [ ] **Politique hiérarchique :** Vérifier que les responsables ne peuvent modifier que les utilisateurs situés sous leur hiérarchie (`UserPolicy`)
```

---

## 5. Execution Protocol for the Agent

1. **Phase 1 — Discovery & Code Exploration:**
   - Run `find_by_name` across `app/Http/Controllers/`, `resources/assets/crmComponents/`, `app/Services/`, `app/Jobs/`, and `routes/web.php` to locate all files associated with the target module.
   - Read the files using `view_file` to catalog every public method, endpoint, form, modal, tab, and button.
2. **Phase 2 — Cross-Verification (Zero Missing Actions):**
   - Cross-check the cataloged features against the 8-Dimension Blueprint table above to ensure no action (modal, batch action, export, toggle, permission) was missed.
3. **Phase 3 — Synthesis & Formatting:**
   - Translate all actions into concise, professional French action items (1 line per action).
   - Group them under logical subtasks with technical path annotations.
4. **Phase 4 — Persistence & Output:**
   - Save the completed document to `docs/clickup_tests_lists/CLICKUP_[MODULE_NAME]_CONCISE.md`.
   - Output the formatted markdown checklist directly in the chat.
