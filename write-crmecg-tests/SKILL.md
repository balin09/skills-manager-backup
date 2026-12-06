---
name: write-crmecg-tests
description: Écrire les tests automatisés d'un fichier ou d'une fonction du CRMECG (contrôleur, service, modèle) en respectant l'infrastructure multi-bases et les conventions du projet. À utiliser quand l'utilisateur pointe un fichier/une fonction et demande d'en écrire les tests. Encode les références tests/README.md (infra) et GUIDE_TESTS.md (bonnes pratiques) plus les patterns validés du projet (TenantTestCase + connexion tenant neutralisée, FK-off, Event/Mail::fake, catalogue tarificateur réel cherché par code, jamais par id).
---

# Écrire des tests CRMECG

Skill pour produire les tests d'une cible fournie (un fichier, une classe, ou une ou plusieurs
fonctions). Objectif : des tests **verts, déterministes, isolés**, conformes à l'infra de test du
projet et aux bonnes pratiques générales.

## Références obligatoires — à (re)lire avant d'écrire

Lire ces deux fichiers **au début** de chaque invocation (ils font autorité, ce skill les résume et
ne les répète pas) :

1. **`tests/README.md`** (racine du projet) — l'infrastructure de test réelle du projet (topologie
   multi-bases, `TenantTestCase`, isolation par transactions, commande `tests:migrate-dbs`).
2. **`references/GUIDE_TESTS.md`** — les bonnes pratiques générales (FIRST, Arrange/Act/Assert,
   nommage, mocks, un test = un comportement, la checklist finale).

Le contenu concret ci-dessous **applique** ces deux docs au contexte CRMECG. En cas de doute sur une
règle générale (nommage, mock, isolation, checklist), la source est `references/GUIDE_TESTS.md` ;
sur l'infra de test, la source est `tests/README.md`.

## Contexte projet (rappel)

- Laravel 12 / PHP 8.4, CRM **multi-tenant**. Contenu métier en **français**, code/commentaires en **anglais**.
- 3 connexions : `mysql` (Mère/globale), `mysql2` (tenant/courtier, dynamique), `mysqlTarificateur`
  (catalogue externe, **vraies données** importées).
- Bases de test : `crmecg_mother_test`, `crmecg_tenant_test`, `crmecg_tarificateur_test`.
- Les tests **ne re-migrent pas** : ils tournent sur les bases construites par `tests:migrate-dbs`,
  chacun isolé dans une **transaction** (rollback). ⚠️ Après avoir ajouté une migration ou un seeder,
  relancer `php artisan tests:migrate-dbs --env=testing`.

## Procédure

### 1. Analyser la cible
Lire le fichier/la fonction et repérer, pour **chaque** méthode :
- **Connexion(s)** touchée(s) : `mysql` / `mysql2` / `mysqlTarificateur` (regarder `protected $connection`
  des modèles). L'init tenant se fait via **`TenantConnectionService::setConnection($courtierId)`**
  (source unique) ; `FonctionController::setConfigMySql2()` n'est plus qu'un **alias legacy** du même
  appel. Le catalogue se branche via `FonctionController::setConfigMySqlTarificateur()`.
- **Couplage Auth** : `Auth::user()`, `courtier_id`, helpers de profil (`isAdminCourtier()`…).
- **Effets externes** : `event(...)`, `Mail::send` / `$this->envoi(...)`, jobs, HTTP, fichiers.
- **Écritures / lectures** en base, et **validation** (`FormRequest`, `$request->validate`).
- **Entrées** attendues (`$request->…`, arguments) et **sortie** observable (retour, réponse JSON, état DB).

### 2. Classer par testabilité
Attaquer **du plus simple au plus complexe** : helpers purs → lectures → écritures simples →
workflows avec effets → calcul. **Ne pas** tester les gros moteurs de calcul sauf demande explicite.

### 3. Écrire les tests
- Un fichier de test par classe/domaine, en miroir du code : `tests/Feature/<Domaine>/<Nom>Test.php`
  (ou `tests/Unit/<Domaine>/` si **aucune** base n'est touchée).
- Bonnes pratiques générales (nommage, Arrange/Act/Assert, un test = un comportement, factory/builder,
  déterminisme) : voir `references/GUIDE_TESTS.md` — non répétées ici. Insertion explicite maîtrisée
  si aucune factory n'existe (voir §5).
- Helpers de test : un helper utile à plusieurs domaines va à la racine de `tests/Support/` ; un helper
  propre à un domaine va dans `tests/Support/<Domaine>/` et ne traite que ce domaine.

### 4. Exécuter et itérer
```bash
export PATH="/c/laragon/bin/php/php-8.4.22-Win32-vs17-x64:$PATH"
php artisan test --filter='<NomDuTest>'
```
Itérer jusqu'au vert. À la fin, lancer le domaine complet (`--filter='<Domaine>'`).

### 5. Signaler les bugs, ne pas les masquer
Si un test échoue parce que la **méthode elle-même est cassée** sur le schéma réel (colonne
inexistante, champ obligatoire non renseigné, `whereIn` sur un scalaire…), **ne pas** trafiquer le
schéma ou le test pour le faire passer. Deux cas :
- **Bug trivial et évident** (import manquant, faute de frappe) → le corriger, et le dire clairement.
- **Bug à impact / ambigu** → **le signaler** à l'utilisateur avec la cause exacte, et couvrir ce qui
  est couvrable. Ne pas modifier la logique métier sans validation.

## Patterns CRMECG (copier-coller)

### Test tenant — squelette
```php
<?php

namespace Tests\Feature\Commission;

use App\Http\Controllers\CommissionController;
use App\Services\TenantConnectionService;
use App\User;
use Illuminate\Support\Facades\DB;
use Tests\TenantTestCase;

class MaFonctionTest extends TenantTestCase
{
    private const COURTIER_ID = 1; // un courtier présent en base MÈRE de test

    private CommissionController $controller;

    protected function setUp(): void
    {
        parent::setUp(); // pointe mysql2 sur la base de test + ouvre les transactions

        // Neutralise la résolution tenant (cf. "Connexion tenant") -> mysql2 reste sur la base de test.
        (new \ReflectionProperty(TenantConnectionService::class, 'memorizedConfigs'))
            ->setValue(null, [self::COURTIER_ID => true]);

        // Auth : un utilisateur du bon courtier.
        $this->actingAs(User::query()->where('courtier_id', self::COURTIER_ID)->firstOrFail());

        // Le contrôleur a des dépendances au constructeur -> le résoudre via le container (pas `new`).
        $this->controller = app(CommissionController::class);

        // seulement si on arrange des lignes avec des *_id fictifs :
        DB::connection('mysql2')->statement('SET FOREIGN_KEY_CHECKS=0');
    }
}
```

### Connexion tenant — neutraliser la résolution
L'init de la connexion tenant est **`TenantConnectionService::setConnection($courtierId)`** (source
unique ; `FonctionController::setConfigMySql2()` n'en est qu'un **alias legacy**). Elle **mémorise** le
courtier dans le cache statique `TenantConnectionService::$memorizedConfigs`. En test, on **pré-remplit**
ce cache par réflexion pour que `setConnection()` (donc aussi `setConfigMySql2()`) devienne un
**no-op** → `mysql2` reste pointé sur la base de test (sinon il repointerait vers la vraie base chiffrée
du courtier) :
```php
(new \ReflectionProperty(\App\Services\TenantConnectionService::class, 'memorizedConfigs'))
    ->setValue(null, [$courtierId => true]);
```

Pour tester un chemin dépendant du **profil**, forcer le profil (comparaison stricte sur les constantes) :
```php
$user->profil_id = \App\Profil::ADMIN_COURTIER; // ou RESPONSABLE_SOCIETE, RESPONSABLE_SITE, ANIMATEUR…
$user->save();
```

### Contrôleurs gras & couplés Auth → appel direct
Instancier le contrôleur et appeler la méthode avec une requête fabriquée :
```php
$request = \Illuminate\Http\Request::create('/x', 'POST', ['gamme' => ['id' => 1], 'typetab' => [1 => 15]]);
$result = $this->controller->maMethode($request);
```

### Effets externes → fake
Dès qu'une méthode émet un événement ou envoie un mail (`$this->envoi(...)`) :
```php
\Illuminate\Support\Facades\Event::fake();
\Illuminate\Support\Facades\Mail::fake();
// ...
Event::assertDispatched(\App\Events\EventNotificationUsers::class);
```

### Code qui diffère un effet après commit → `$runAfterCommitCallbacks`
La transaction englobante du test n'est jamais validée : un `DB::afterCommit()` (ou
`dispatch()->afterCommit()`) dans le code testé **ne s'exécute jamais** par défaut, et l'assertion
sur son effet échoue alors que le code est juste. Activer l'option (désactivée par défaut) :
```php
class MonTest extends TenantTestCase
{
    protected bool $runAfterCommitCallbacks = true;

    public function test_effet_differe_jusqu_au_commit(): void
    {
        DB::connection('mysql2')->beginTransaction();   // transaction ouverte "par le code"
        // ... action qui diffère l'effet ...
        // effet pas encore visible ici
        DB::connection('mysql2')->commit();             // ou rollBack() : l'effet est abandonné
        // effet visible ici
    }
}
```
Sans transaction ouverte par le test, l'effet s'exécute tout de suite. Exemple complet :
`tests/Unit/Fiche360/ResumeIaTriggersTest.php`.

### Tarificateur → vraies données, jamais d'ids en dur
Ne pas fabriquer de `Compagnie`/`Gamme`/`Garantie` (catalogue externe, connexion non
transactionnelle) : lire le catalogue importé en cherchant la ligne **par ce dont le test
a besoin**, jamais par id : en priorité le `code` de la gamme ou de la garantie (notre
code interne, stable), sinon le code compagnie, le slug de branche ou des champs de la gamme
comme `ws_souscription`, `vente_couplee`.
```php
$garantie = Garantie::where('code', 'SanteSeniorV1-01')->first();
```
Avant toute recherche dans le catalogue (garantie, gamme, compagnie…), lire
`tests/Support/TarificateurCatalogue.php` : réutiliser une méthode existante, sinon y ajouter la recherche si
elle peut servir à d'autres tests — jamais dans un helper de domaine.
Si aucune ligne ne correspond, le test doit échouer avec un message explicite (pas de
repli silencieux sur une autre ligne). Explorer le catalogue au besoin :
```bash
export PATH="/c/laragon/bin/mysql/mysql-8.4.3-winx64/bin:$PATH"
mysql -uroot -h127.0.0.1 crmecg_tarificateur_test -e \
  "SELECT ga.code AS garantie_code, gm.code AS gamme_code, c.code AS compagnie_code, gm.branche_id, ga.libelle FROM garanties ga JOIN gammes gm ON gm.id=ga.gamme_id JOIN compagnies c ON c.id=gm.compagnie_id LIMIT 5;"
```

### Assertions base — la connexion est le 3ᵉ argument
```php
$this->assertDatabaseHas('seuilcommissions', ['site_id' => 7, 'chut_cac' => 150], 'mysql2');
$this->assertSoftDeleted('taux_commissions', ['id' => $t->id], 'mysql2');
// ⚠️ NE PAS écrire 'mysql2.seuilcommissions' (interprété comme un schéma inconnu).
```

### Factory sur un modèle legacy de `app/` (racine)
Les modèles à la racine `app/` (non `app/Models/`) doivent câbler leur factory explicitement :
```php
// dans le modèle App\TauxCommission
use Illuminate\Database\Eloquent\Factories\HasFactory;
protected static function newFactory() { return \Database\Factories\TauxCommissionFactory::new(); }
```
Un modèle **sans `$fillable`** (ex. `App\Database`) se remplit par affectations explicites, pas par
`create([...])` (sinon `MassAssignmentException`).

## Inspecter le schéma AVANT d'arranger

Beaucoup de tables tenant ont des colonnes **NOT NULL sans défaut** (souvent des colonnes de
« dispatch ») qu'il faut **toutes** renseigner à l'insertion. Toujours les lister d'abord :
```bash
export PATH="/c/laragon/bin/mysql/mysql-8.4.3-winx64/bin:$PATH"
mysql -uroot -h127.0.0.1 crmecg_tenant_test -e \
  "SELECT COLUMN_NAME FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA='crmecg_tenant_test' AND TABLE_NAME='<table>'
     AND IS_NULLABLE='NO' AND COLUMN_DEFAULT IS NULL;"
```
Attention : certains modèles ont un `$table` **non standard** (ex. `chuteBordereauConseiller` →
`chute_bordereau_conseiller` au singulier) — vérifier `protected $table` du modèle.

Pour un arrange lourd (nombreuses colonnes), insérer via `DB::connection('mysql2')->table('…')->insert([...])`
plutôt que par le modèle : plus concis et indépendant de `$fillable`/`$guarded`.

## Interdits / garde-fous

- **Ne jamais** lancer `migrate`, `migrate:fresh`, `courtier:migrate`, seeders, `npm`, ou toute
  commande destructive (voir `CLAUDE.md`). La **seule** commande de build autorisée pour les tests est
  `php artisan tests:migrate-dbs --env=testing` (garde-fou : refuse les bases ne finissant pas par `_test`).
- **Ne cibler que** les bases `*_test`. `DB_DATABASE=dbm` (dans `.env`) est une **vraie base de dev** :
  ne pas la toucher.
- Messages de validation en **français**, code/noms/commentaires en **anglais**.

## Checklist finale (avant de rendre / committer)

Checklist générale : voir `references/GUIDE_TESTS.md` §6 (nommage, Arrange/Act/Assert, isolation,
déterminisme, assertions sur le résultat observable, mocks).

En plus, spécifique CRMECG :
- [ ] Assertions DB avec la connexion en 3ᵉ argument (`assertDatabaseHas(..., 'mysql2')`).
- [ ] `php artisan test --filter=...` **au vert** ; suite du domaine relancée.
- [ ] Bugs éventuels **corrigés (si triviaux) ou signalés** clairement.
