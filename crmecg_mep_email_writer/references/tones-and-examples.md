# Tones and Reference Examples

This reference document provides concrete templates and full examples for each supported tone in `crmecg_mep_email_writer`.

---

## 1. Tone: `standard` (Défaut - Métier & Produit)

### Cas d'usage
Communication officielle adressée à l'ensemble des collaborateurs, équipes métier, gestionnaires et responsables d'équipe lors d'une mise en production majeure.

### Exemple de Référence Absolue

```text
Bonjour à tous,

Dans le cadre de l'amélioration de la gestion des mises à jour de contrats, nous avons le plaisir de vous informer de la mise en place de la mise à jour sélective des champs au sein du module de portefeuille.

Contenu de la mise en production
Cette évolution comprend notamment :

La sélection champ par champ
Permettant de choisir précisément quels champs mettre à jour lors de la validation d'un fichier d'import. Chaque écart détecté dans les traces dispose désormais d'une case à cocher pour accepter ou ignorer la modification.

La mise à jour en masse par colonne
Permettant de sélectionner rapidement tous les champs d'un type donné (Nom, Email, Code postal, etc.) sur l'ensemble des contrats affichés via le nouveau filtre "Colonne à mettre à jour", pour un traitement groupé efficace.

La préservation de l'historique
Permettant de conserver la visibilité sur les écarts non retenus. Les modifications non sélectionnées restent affichées dans les traces pour information, sans être appliquées aux données CRM, assurant ainsi une traçabilité complète.

Le filtrage par couleur
Permettant de cibler rapidement les contrats selon leur type de modification (Rouge, Orange, Vert) via le nouveau filtre "Filtrer par changement couleur", pour un traitement prioritaire et organisé.

Traitement plus rapide des fichiers d'import
Les fichiers intermédiaires sont désormais traités et stockés dans un format optimisé, réduisant les temps d'attente lors de l'import et du chargement des contrats.

Mises à jour et créations en arrière-plan
Les opérations de mise à jour, création, annulation, résiliation, impayé et remise en vigueur de contrats sont maintenant traitées en arrière-plan, libérant l'interface utilisateur et permettant un suivi de progression en temps réel.

Exclusion par sites lors de l'injection des impayés
Lors de l'injection des impayés, il est désormais possible de sélectionner des sites à exclure. Les contrats appartenant à un site exclu sélectionné sont automatiquement ignorés lors du traitement, permettant un ciblage précis des contrats à impayer.

Nouveau statut "Recouvrement et déjà résilié"
Un nouveau statut automatique "Recouvrement et déjà résilié" a été ajouté. De plus, une nouvelle colonne affichant le nombre de contrats "Recouvrement et déjà résilié" a été ajoutée au niveau de l'interface des statistiques impayés, permettant un suivi dédié de ces contrats.

Améliorations visuelles et regroupement sur les listings de contrats
Des améliorations de design ont été apportées aux listings de contrats dans les modules d'importation et d'annulation, offrant une meilleure lisibilité et une navigation plus fluide. Un regroupement logique des informations a également été mis en place pour faciliter la consultation et le traitement des contrats.



Objectifs
Ces améliorations ont pour objectif de :
Offrir un contrôle granulaire sur les mises à jour de contrats.
Réduire les erreurs de mise à jour involontaires.
Faciliter le traitement groupé de modifications ciblées.
Faciliter le ciblage des contrats nécessitant une attention particulière.
Améliorer la précision et la qualité des données dans le CRM.
Réduire les temps d'attente lors des traitements de fichiers.
Améliorer l'expérience utilisateur lors des opérations en masse
Permettre l'exclusion sélective de sites lors des injections d'impayés pour éviter les traitements indésirables.
Assurer un suivi précis des contrats en situation de recouvrement déjà résiliés via un nouveau statut dédié et un compteur dans les statistiques impayés.
Améliorer le confort visuel et l'ergonomie des listings de contrats pour les opérations d'importation et d'annulation.

Bien cordialement,
```

---

## 2. Tone: `technique` (Équipe IT / DevOps / Architecture)

### Cas d'usage
Communication pour l'équipe technique, les développeurs, DevOps, le Lead Tech ou les astreintes.

### Structure
- **Introduction :** Annonce de la livraison technique, numéro de version / tag, branches déployées.
- **Section 1 : Détails techniques & Architecture :** Jobs asynchrones, files de queue (ex: Redis/Horizon), refontes SQL, nouveaux endpoints API, modifications de schéma / migrations.
- **Section 2 : Performance & Sécurité :** Gains mesurés, indexations, sanitization, gestion des erreurs et logs.
- **Section 3 : Dépendances & Rétrocompatibilité :** Breaking changes (s'il y en a), variables d'environnement (.env), prérequis de déploiement.

---

## 3. Tone: `executif` (Direction / Management)

### Cas d'usage
Note de synthèse pour la Direction Générale, le CODIR ou les responsables d'entités.

### Structure
- **Accroche :** Résumé en une phrase du jalon franchi.
- **Gains clés :** 3 à 4 tirets axés productivité, ROI, conformité et réduction des risques.
- **Prochaines étapes :** Calendrier prévisionnel ou déploiement filiales.

---

## 4. Tone: `pedagogique` (Conduite du changement / Support)

### Cas d'usage
Accompagnement des utilisateurs finaux, animateurs de formation, service support.

### Structure
- **Introduction conviviale et rassurante.**
- **Ce qui change pour vous concrètement :** Cas d'usage pas-à-pas avec astuces d'utilisation.
- **Où trouver de l'aide :** Liens documentation, contacts support, sessions de formation prévues.

---

## 5. Tone: `interne-friendly` (Équipe interne / Agile)

### Cas d'usage
Canaux Slack/Teams, communication de fin de sprint au sein de l'équipe produit & technique.

### Structure
- Salutation informelle ("Hello à tous", "Hello la team").
- Présentation courte des "ships" du sprint avec ton dynamique.
- Remerciements / Bravo à l'équipe.
