---
name: crmecg_mep_email_writer
description: "Draft professional release announcement emails, deployment notes, and mise en production (MEP) communications for new features, modules, or bugfixes. Triggers whenever the user wants to write an email announcing a release, deployment, feature update, MEP, or sprint delivery, or asks to format release notes into an announcement email. Supports configurable tone parameters (standard/métier, technique/IT, exécutif/direction, pédagogique/formation, interne-friendly) with a structured default matching corporate release communication standards."
---

# CRMECG MEP Email Writer

This skill drafts clear, high-impact **release announcement emails** (mise en production / déploiement de fonctionnalités / refontes applicatives). It translates technical changes, commits, tickets, or feature lists into structured, professional emails tailored to specific audiences.

---

## 1. Structure Canonique (Format Standard par Défaut)

Par défaut, tout email généré adopte strictement la structure, la typographie et le ton de l'email de référence ci-dessous :

```text
Bonjour à tous,

Dans le cadre de [Périmètre / Amélioration globale], nous avons le plaisir de vous informer de la mise en place de [Nom principal de l'évolution / version] au sein du [Module / Application].

Contenu de la mise en production
Cette évolution comprend notamment :

[Titre de la fonctionnalité 1]
Permettant de [explication active du fonctionnement, des écrans/champs concernés et du bénéfice direct].

[Titre de la fonctionnalité 2]
[Explication active débutant par un participe présent ou une formulation dynamique : "Permettant de...", "Les opérations de... sont désormais...", "Lors de [action], il est désormais possible de..."].

[...]

Objectifs
Ces améliorations ont pour objectif de :
[Verbe d'action à l'infinitif] [Bénéfice opérationnel 1].
[Verbe d'action à l'infinitif] [Bénéfice opérationnel 2].
[Verbe d'action à l'infinitif] [Bénéfice opérationnel 3].
[Verbe d'action à l'infinitif] [Bénéfice opérationnel 4].

Bien cordialement,
```

---

## 2. Paramètre de Tonalité (`tone`)

Le skill accepte un paramètre optionnel de tonalité (spécifié via `tone: <valeur>` ou formulé naturellement dans la demande) :

| Tonalité | Cible | Caractéristiques | Exemple d'accroche |
| :--- | :--- | :--- | :--- |
| **`standard`** *(défaut)* | Utilisateurs métier, équipes opérationnelles, management intermédiaire | Professionnel, valorisant, axé sur les bénéfices opérationnels et la fluidité au quotidien. Structure stricte : *Contenu de la mise en production* + *Objectifs*. | *"Dans le cadre de l'amélioration de..., nous avons le plaisir de vous informer de la mise en place de..."* |
| **`technique`** | Développeurs, DevOps, IT, Lead Tech, RSSI | Précis, axé architecture, jobs asynchrones, performances de requêtes, endpoints API, sécurité, migrations BD, rétrocompatibilité. | *"Dans le cadre du déploiement technique de la version X / sprint Y, voici les détails d'implémentation et impacts d'infrastructure :"* |
| **`executif`** | Direction générale, CODIR, directeurs de filiales / pôles | Synthétique, chiffres-clés, gains de productivité, réduction du risque opérationnel, ROI. Maximum 3 à 5 points d'impact. | *"Nous vous informons de la mise en service réussie de... Les impacts majeurs sur notre efficacité opérationnelle sont :"* |
| **`pedagogique`** | Utilisateurs finaux, support client, formation, conduite du changement | Très didactique, rassurant, orienté « Ce qui change pour vous concrètement », conseils d'utilisation pas-à-pas, FAQ/Support. | *"Afin de simplifier vos démarches au quotidien, de nouveaux outils sont disponibles dès aujourd'hui sur votre espace..."* |
| **`interne-friendly`** | Équipe interne, ambiance start-up / scale-up, communication de sprint | Dynamique, chaleureux, concis, direct, célébration du travail d'équipe. | *"Hello l'équipe 👋 Bonne nouvelle : la mise à jour sur [module] est en ligne ! Voici ce qui change :"* |

---

## 3. Règles de Rédaction Strictes

### A. Règle d'or de la section "Contenu de la mise en production"
1. **Nommage explicite de chaque point :** Chaque point doit avoir un intitulé clair, sans jargon inutile, reflétant la valeur apportée (ex. *« La sélection champ par champ »*, *« Mises à jour et créations en arrière-plan »*).
2. **Formulation active et contextualisée :**
   - Privilégier les tournures dynamiques :
     - *« Permettant de choisir précisément... »*
     - *« Les fichiers intermédiaires sont désormais traités et stockés dans un format optimisé... »*
     - *« Lors de [l'action X], il est désormais possible de [action Y]... »*
   - Toujours préciser **l'élément d'interface ou le mécanisme** (nouveau filtre, case à cocher, colonne, statut, traitement asynchrone).

### B. Règle d'or de la section "Objectifs"
1. **Verbes d'action à l'infinitif en début de chaque ligne :**
   - *Offrir* un contrôle granulaire...
   - *Réduire* les temps d'attente / les erreurs...
   - *Faciliter* le traitement groupé / le ciblage...
   - *Améliorer* la précision des données / l'expérience utilisateur...
   - *Permettre* l'exclusion sélective...
   - *Assurer* un suivi précis et continu...
2. **Alignement 1:1 avec le contenu :** Chaque objectif doit correspondre directement à l'une des améliorations listées plus haut.

### C. Règles de Style & Orthotypographie
- **Langue :** Français impeccable, style professionnel soutenu et fluide.
- **Ponctuation :** Majuscule en début de ligne, points en fin de phrase.
- **Pas de mise en forme superflue :** Ne pas noyer le texte sous des emojis ou du markdown complexe. La structure aérée suffit à donner toute la clarté nécessaire.

---

## 4. Workflow de Génération

Quand l'utilisateur demande de rédiger un email :

1. **Identifier la source d'entrée :**
   - Si l'utilisateur fournit une liste brute d'évolutions : organiser, clarifier et structurer selon le modèle.
   - Si l'utilisateur pointe des commits Git / une PR / un ticket ClickUp / du code : extraire les fonctionnalités réelles, isoler la valeur utilisateur et formuler les impacts.
   - Si des informations manquent (ex. le nom du module ou le cadre général) : déduire logiquement du contexte ou poser une question rapide.

2. **Déterminer la tonalité :**
   - Si aucune tonalité n'est précisée, appliquer **`standard`** (le ton par défaut identique à l'exemple fourni).
   - Si une tonalité spécifique est demandée (`technique`, `executif`, `pedagogique`, `interne-friendly`), adapter le vocabulaire, la granularité et les formules de politesse conformément au tableau de la section 2.

3. **Restitution :**
   - Générer l'email complet, directement prêt à être copié-collé dans un client mail.
   - Proposer en fin de réponse les variantes ou ajustements possibles si l'utilisateur souhaite modifier le périmètre ou le niveau de détail.
