# Guide des tests — organisation & bonnes pratiques

Guide **général** (indépendant d'un projet précis) sur la façon d'organiser une suite de tests et
d'écrire de bons tests. Les exemples utilisent la saveur PHP / PHPUnit / Laravel, mais les principes
valent pour n'importe quel langage ou framework.

---

## 1. Organisation des dossiers

Convention répandue pour un projet PHP/Laravel. L'idée : séparer par **nature de test** et isoler le
**matériel de support** des tests eux-mêmes.

```
tests/
├─ TestCase.php          # classe de base commune (bootstrap, helpers partagés)
├─ CreatesApplication.php# démarrage de l'application pour les tests
│
├─ Unit/                 # tests UNITAIRES : une classe isolée, sans I/O
│                        #   → rapides, aucune base de données ni réseau
│
├─ Feature/              # tests FONCTIONNELS / d'intégration : plusieurs
│  │                     #   composants ensemble (DB, HTTP, events…)
│  └─ <Domaine>/         #   sous-dossiers par domaine métier
│
├─ Support/              # outils réutilisables : builders de données,
│                        #   traits, factories custom, assertions maison
│
├─ Fixtures/             # données figées : fichiers d'exemple, dumps,
│                        #   scripts de préparation de l'environnement
│
└─ Disabled/             # (optionnel) tests mis en pause, non exécutés
```

À la racine du projet :

| Fichier | Rôle |
|---|---|
| `phpunit.xml` | Config du runner : quels dossiers sont des suites, variables d'env de test |
| `.env.testing` | Environnement dédié aux tests (base de test, drivers neutralisés) |

### Unit vs Feature — la distinction clé

| | **Unit** | **Feature / Integration** |
|---|---|---|
| Portée | une classe / méthode isolée | plusieurs composants ensemble |
| Dépendances | aucune (ou mockées) | base de données, HTTP, events réels |
| Vitesse | très rapide (ms) | plus lent |
| Quand | logique pure, calculs, règles | parcours, endpoints, flux métier |

> Règle simple : si le test a besoin de la base de données ou de la couche HTTP, c'est un test
> **Feature** ; sinon c'est un test **Unit**.

### Ce qui ne va PAS dans les tests eux-mêmes
- Les **builders / helpers** → `Support/` (pas de copier-coller de setup dans chaque test).
- Les **données figées** (fichiers, dumps) → `Fixtures/`.
- La **config** → `phpunit.xml` / `.env.testing`.

---

## 2. Anatomie d'un test — Arrange · Act · Assert

Structurer chaque test en trois temps rend l'intention limpide :

```php
public function test_une_regle_metier(): void
{
    // Arrange — préparer l'état de départ
    $panier = PanierFactory::new()->avecArticles(3)->create();

    // Act — déclencher l'action à vérifier
    $total = $panier->calculerTotal();

    // Assert — vérifier le résultat attendu
    $this->assertSame(150.0, $total);
}
```

---

## 3. Bonnes pratiques

### Les principes F.I.R.S.T
- **Fast** — un test doit être rapide (mocke ce qui est lent, voir §4).
- **Independent** — aucun test ne dépend d'un autre ni de l'ordre d'exécution.
- **Repeatable** — même résultat à chaque exécution, partout (déterministe).
- **Self-validating** — passe ou échoue, sans interprétation humaine.
- **Timely** — écrit au plus près du code (idéalement avec, ou juste après).

### Nommer clairement
Le nom décrit **le comportement vérifié**, pas la mécanique :
```php
// ✓ bon
test_une_commande_payee_declenche_l_expedition()
// ✗ vague
test_commande()
```

### Un test = un comportement
Un test vérifie **une** chose. S'il faut « et aussi… », c'est probablement deux tests. Plusieurs
`assert` sont acceptables tant qu'ils décrivent le **même** comportement.

### Isolation & indépendance
- Chaque test part d'un **état propre** (transaction annulée, base réinitialisée, etc.).
- Ne jamais s'appuyer sur une donnée créée par un autre test.
- Après modification en base, **relire** la valeur (`->fresh()` / re-fetch) avant d'asserter.

### Déterminisme
- Figer le **temps** (`Carbon::setTestNow(...)`) et le **hasard** (seed fixe) — jamais `now()`
  brut ni valeurs aléatoires non contrôlées dans une assertion.
- Ne dépendre ni du réseau, ni de l'horloge, ni du fuseau de la machine.

### Générer la donnée proprement
- Utiliser des **factories / builders**, pas des insertions manuelles ni du SQL brut.
- Un setup complexe et répété → l'extraire dans un **builder** (`Support/`), pas le dupliquer.

### Tester le comportement, pas l'implémentation
- Asserter un **résultat observable** (retour, état, effet), pas « telle méthode privée est
  appelée ». Un test couplé à l'implémentation casse au moindre refactor.

### Lisibilité
- Pas de logique conditionnelle (`if`/`for`) dans un test : un test doit être « plat » et évident.
- Des valeurs explicites plutôt que calculées : on veut voir l'attendu **en dur**.

### Arbre de test qui suit le code
- Un fichier de test par classe/fonctionnalité, organisé en miroir du code source.

---

## 4. Les mocks — notion & usage

### Qu'est-ce qu'un mock ?
Un **mock** (ou doublure de test) remplace une vraie dépendance par un faux objet le temps du test,
pour le rendre **rapide**, **déterministe** et **sans effet de bord**.

On distingue souvent (vocabulaire xUnit) :
| Type | Rôle |
|---|---|
| **Dummy** | objet passé mais jamais utilisé (remplit une signature) |
| **Stub** | renvoie des réponses prédéfinies (« quand on demande X, réponds Y ») |
| **Mock** | comme un stub, mais **vérifie** aussi que l'appel a bien eu lieu |
| **Fake** | implémentation allégée mais fonctionnelle (ex. base en mémoire) |
| **Spy** | enregistre les appels pour les inspecter après coup |

### Quand mocker — l'extérieur
Tout ce qui est **externe, lent ou non-déterministe** :
- APIs / services tiers, appels réseau (HTTP)
- E-mails, notifications, files d'attente (queues), jobs
- Système de fichiers, stockage objet
- Le **temps** et le **hasard**

```php
// e-mail : rien n'est réellement envoyé
Mail::fake();
// ... action ...
Mail::assertSent(CommandeExpediee::class);

// HTTP sortant : réponse simulée
Http::fake(['api.exemple.com/*' => Http::response(['ok' => true], 200)]);

// objet custom : double avec Mockery
$this->mock(PaiementGateway::class)
     ->shouldReceive('debiter')
     ->once()
     ->andReturn(true);
```

### Quand NE PAS mocker — le code sous test
- **Ne mocke jamais la classe que tu es en train de tester** — tu testerais le mock, pas ton code.
- Évite de mocker ta **base de données** ou tes **modèles** si tu peux utiliser une vraie base de
  test : les tests sur données réelles attrapent bien plus de bugs.
- Ne mocke pas de la **logique métier** que le test doit justement valider.

### Le piège du sur-mock
Trop de mocks = des tests **fragiles** (ils cassent au moindre refactor) qui **ne prouvent plus
grand-chose** (on vérifie des appels internes, pas un résultat). Règle : mocke la **frontière**
(l'extérieur du système), teste **le vrai** à l'intérieur.

---

## 5. Pièges courants

| ✗ Piège | ➜ Correctif |
|---|---|
| Tests dépendants de l'ordre d'exécution | Isoler chaque test (rollback / reset) |
| Dépendre de `now()`, du hasard, du réseau | Figer le temps / le seed ; mocker l'extérieur |
| Construire la donnée à la main, dupliquée | Factories + builders réutilisables |
| Asserter l'implémentation (appels internes) | Asserter le résultat observable |
| Oublier de relire la donnée après écriture | `->fresh()` / re-fetch avant l'assertion |
| Sur-mocker (mocker le code sous test) | Ne mocker que les dépendances externes |
| Un test qui vérifie 5 choses à la fois | Un test = un comportement |
| Logique (`if`/`for`) dans le test | Test plat, valeurs en dur |

---

## 6. Checklist avant de committer un test

- [ ] Le nom décrit le comportement vérifié.
- [ ] Structure Arrange / Act / Assert lisible.
- [ ] Aucune dépendance à un autre test ni à l'ordre.
- [ ] Déterministe (temps/hasard/réseau maîtrisés).
- [ ] Donnée via factory/builder, pas en dur ni en SQL brut.
- [ ] Assertions sur le résultat, pas sur l'implémentation.
- [ ] Dépendances externes mockées ; code métier réel.
- [ ] Le test échoue si on casse le comportement (vérifié en le cassant volontairement).
