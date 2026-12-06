# PHP / Laravel Standards (CRMECG)

## Database connections — the #1 source of bugs

Three connections exist. Never let a query silently default to the wrong one:

| Connection | Purpose |
|---|---|
| `mysql` | Global/mother DB |
| `mysql2` | Tenant DB — must be initialized before any tenant query |
| `mysqlTarificateur` | Shared catalogue, externally managed — never touch its schema from this app |

**If the code being refactored queries tenant (`mysql2`) data**, check that the tenant connection is
initialized before the query runs:

```php
FonctionController::setConfigMysql2($courtierId);
// tenant queries here
```

`$courtierId` comes from `Auth::user()->courtier_id` inside a request/controller context. Inside a
job, command, or queued handler, `Auth::user()` does not exist — the courtier ID must be passed in
explicitly and stored on the job:

```php
public function __construct(private int $courtierId) {}

public function handle(): void
{
    FonctionController::setConfigMysql2($this->courtierId);
    // tenant queries here
}
```

If you're refactoring a method and notice it queries `mysql2` tables without this init step anywhere
in the call chain, that's a bug to flag — even if fixing it isn't the primary ask, mention it.

Any DB-backed validation rule must be connection-prefixed: `'exists:mysql2.dossiers,id'`, and if a
FormRequest uses such a rule, the connection must be initialized in `prepareForValidation()`.

Many tenant models use dynamic table/database name prefixes — read the model class before assuming a
refactor of a query against it is safe.

## Controllers, services, requests

- Controllers stay thin — if a refactor is pulling logic *out* of a controller, the destination is a
  Service class (for logic spanning multiple models or reused elsewhere), not a fatter controller
  method or a Model.
- Use a `FormRequest` for validation that's complex, DB-dependent, or reused across routes; inline
  `$request->validate()` is fine for simple, self-contained cases — don't over-engineer a one-off
  validation into a FormRequest just for consistency.
- Never interpolate raw request input into `orderBy`, `whereIn`, or raw SQL — whitelist allowed values
  explicitly. If a refactor finds this pattern, fixing it is in scope even if not explicitly requested,
  since it's a security issue, not a style issue.
- Avoid row-by-row loops for DB operations unless there are genuine per-record side effects (e.g.
  firing an event per record). A loop doing `Model::create()` per iteration over a known dataset is
  almost always better as a single bulk insert/update.
- New models belong in `app/` (project root), not `app/Models/` — this project predates that Laravel
  convention. Don't move an existing model into `app/Models/` as a side effect of an unrelated refactor.

## Authorization

- Route middleware (`->middleware('permissions:slug-name')`) gates broad module access.
- Policies (`$this->authorize()`, or inside a FormRequest) gate record/action-level checks.
- These two layers can coexist for the same route — that's not duplication. Don't add a Policy to an
  existing module as a side effect of a refactor unless that's the explicit ask; don't duplicate the
  exact same check in both layers either.

## Pivot table semantics — don't misuse when refactoring queries that touch these

- `site_user`: responsable-site assignments only — **not** a general user-site membership table. Never
  treat `$user->site` / `$user->sites` as a general-purpose site lookup for non-responsable-site
  profiles, and never default to "first société" as a substitute for real logic.
- `societe_user`: responsable-société assignments only.
- `equipe_user`: équipe members/responsables only.
- `service_user`: service membership (gestionnaires). Gestionnaires' dossier visibility flows from
  `branche_entite_service` (`service_id`, `entitable_type`, `entitable_id`, `branches` JSON) — not from
  site/équipe tables.

Use `UserService::getUserVisibleHierarchy($user, $activeUsersOnly, $all)` for hierarchy queries rather
than reimplementing traversal logic inline.

Profile helper methods available on `User` for coarser checks (prefer these over inline `profil_id`
comparisons found during a refactor): `isAdmin()`, `isSuperAdmin()`, `isAdminCourtier()`,
`isResponsableCourtier()`, `isResponsableSociete()`, `isResponsableSite()`.

## Naming and comments

- Code, variable/method names, and comments: English only, even though user-facing strings and DB
  field values are French. Don't "fix" a French DB field value or French-facing validation message
  during a refactor — that's data/UX, not code style.
- Comments explain *why*, never *what* — if a refactor makes the code self-explanatory, delete
  redundant "what" comments rather than updating them to match.
- Routes/URLs: kebab-case (`/dossier-assignment/fetch-data`).
- Routing is RESTful: `GET /resources` → `index`, `POST /resources` → `store`, etc. — if a refactor
  touches route-handler naming, keep it aligned with this.

## What NOT to do during a refactor

Do not run `php artisan migrate` (or any variant), `courtier:migrate`, `courtier:seed`/`db:seed`,
`composer update`/`npm update`, or any destructive DB/filesystem command as part of "verifying" a
refactor. If a schema or seed change genuinely seems necessary, present the exact command and ask the
user to run it — never run it yourself.