---
name: backend-conventions
description: Use when writing or refactoring any code that runs past the HTTP/queue/CLI entry boundary in CRMECG, or when auditing a backend file/module for security or quality issues. Covers Request handling, where validation happens, tenant/user context, when a DTO is worth it, safe sequencing of signature changes, consolidating duplicated fixes across call sites, and a checklist of issue types to check for during a manual audit.
---

# CRMECG — Beyond-the-boundary conventions

Context: business logic in this codebase has been getting pulled out of controllers into
services, often keeping `Request $request` as the parameter to minimize behavior change while the
extraction itself was being tested. The rules below aren't specific to services, though — they
apply to anything that runs past the same boundary `CLAUDE.md` already defines for tenant
connections: **"the boundary is the `database` middleware for HTTP, or the entry method for
queued and CLI work... below that, assume it is already set."** Same boundary, same idea, extended
to `Request`, validation, and user/tenant context in general. Applies equally to a Service, a Job,
a Console Command calling into a Service, a Policy, a Trait, or a private helper method anywhere.

## 1. Never type-hint `Request` past the entry boundary

No method past the controller action, the Job's `handle()`, or the Command's `handle()` — public
or private, Service or Job or anything else — should accept `Request` as a parameter. If nothing
past the boundary ever declares `Request` as a param type, nobody will ever need to fabricate one
(`new Request($data)`) to call it. That's a stronger rule than "don't construct `new Request()`":
the construction is just the symptom of a method signature that shouldn't exist in the first place.

This matters more for Jobs than it does for services: a queued Job's properties get **serialized**
to go on the queue. A `Request` object doesn't survive that — a Job holding one breaks the moment
it's actually queued instead of run inline. STATE.md already documents this exact failure mode
elsewhere: *"the 8 `Signature*` jobs `implements ShouldQueue` but are always invoked as
`(new X)->handle()`; they break if ever actually queued."* Same root cause as the Request problem —
something past the entry boundary is holding an object that doesn't belong there.

## 2. Validate at the boundary, trust everything below it

Validation happens at the entry point — FormRequest or inline `$request->validate()` in the
controller (per the existing rule in `CLAUDE.md`) — never inside a Service, Job, or anything else
downstream. Pass `$request->validated()` (or explicit named fields from it) inward — never
`$request->all()`. Code below the boundary should be able to assume the data it receives is
already correct; it shouldn't re-derive or re-check it.

## 3. Pass user/tenant context explicitly — this is not about DB connection selection

Tenant **connection selection** stays exactly as `CLAUDE.md` already states: set once at the
`database` middleware (HTTP) or the job/CLI entry point, never below that. This rule doesn't
change that.

What it adds: nothing past the boundary should call `Auth::user()` itself for **business logic**
(who's acting, what they're allowed to see). Take `User $user` as an explicit parameter instead.

For a Service this is a coupling/testability issue — it becomes hard to call from a job, a console
command, or a unit test without faking a session. For a **Job specifically it can be a correctness
issue**: there is no HTTP session in a queue worker, so `Auth::user()` inside a Job's `handle()`
may not return what you expect at all. The user (or user id) has to be captured explicitly when the
Job is constructed, before it's dispatched — not resolved later when it runs.

## 3b. `profil_id` selects the scope; permissions decide visibility

These are two different questions and the code answers them with two different inputs.

`profil_id` says **which pivot table holds this user's entities** -- `societe_user` for a
responsable societe, `site_user` for a responsable site, `equipe_user` for an animateur.
That is entity resolution, and there is no permission slug that can answer it: the tables
genuinely differ. Using `profil_id` for this is correct, not a violation of the CLAUDE.md
rule against gating on `profil_id` -- that rule targets *permission* decisions.

Permissions decide **what the user may see** once the scope is known: an all-levels slug
lifts the restriction entirely, and route middleware gates the endpoint.

Note also that a **role** carrying a profil's name is not the same as that `profil_id`.
`isAnimateur()` reads `profil_id`, so a user with the animateur role and the conseiller
profil is not an animateur to this code. A conseiller holding the animateur role has been
given that role's permissions -- the set grouped under the name -- nothing more: his profil,
and therefore his scope, is still conseiller.

## 4. Explicit arguments vs. a DTO — don't force one by default

Default to named, typed scalar arguments, wherever the code lives. Introduce a DTO/value object
only when at least one of these is true:

- **Field count** — roughly 5+ related fields (matches this codebase's own PARAMS detector
  precedent: 1-2 fields is fine, 3-5 is acceptable, 6+ is where structure earns its keep).
- **Reused across call sites** — the strongest signal, regardless of which layer. If two different
  callers (e.g. a controller and an internal caller building a synthetic request, or a Job and the
  Command that dispatches it) need the same shape, a DTO is a single contract both build toward
  instead of duplicated param lists that drift when one changes.
- **Normalization has to happen once, consistently** — e.g. a sort-direction whitelist belongs in
  the DTO's factory so every caller gets it automatically, instead of each call site reimplementing it.

A 2-3 param method with one caller does not need a DTO — that's a class and a file for no payoff.

### Worked example (two callers, one DTO)

```php
final class TicketSearchCriteria
{
    public function __construct(
        public readonly ?string $keyword = null,
        public readonly ?string $startDate = null,
        public readonly ?string $endDate = null,
        public readonly string $sortCreatedAtOrder = 'DESC',
        public readonly bool $withClosedTickets = false,
        // ...
    ) {}

    public static function fromArray(array $data): self
    {
        return new self(
            keyword: $data['keyword'] ?? null,
            startDate: $data['startDate'] ?? null,
            endDate: $data['endDate'] ?? null,
            sortCreatedAtOrder: in_array(strtolower((string) ($data['sortCreatedAt'] ?? '')), ['asc', 'desc'], true)
                ? strtoupper($data['sortCreatedAt']) : 'DESC',
            withClosedTickets: filter_var($data['withClosedTickets'] ?? false, FILTER_VALIDATE_BOOLEAN),
        );
    }
}
```

Service signature: `searchByObjet(TicketSearchCriteria $criteria): array` — no `Request` anywhere.
(This example happens to be a Service; the same shape applies if the two callers were a Command
and the Job it dispatches instead.)

Caller A, a controller action, validates then builds the DTO from validated data:
```php
$criteria = TicketSearchCriteria::fromArray($request->validate([
    'keyword' => 'nullable|string',
    'sortCreatedAt' => 'nullable|in:asc,desc',
]));
return $this->ticketService->searchByObjet($criteria);
```

Caller B, an internal caller that used to do `new Request($data)` to satisfy the old signature,
now builds the same DTO directly from the array it already has — no fake Request needed:
```php
$data = json_decode($request->searchBarTicketsParams, true);
$searchBarTickets = $this->searchByObjet(TicketSearchCriteria::fromArray($data));
```

## 5. Sequencing guardrail — check before you touch an existing signature

This is for *new* extractions and *deliberately scheduled* hardening of existing code — not a
license to rewrite every signature on sight, in services or anywhere else. Before changing an
existing method's signature:

1. Check its caller count (`audit/pipeline/callers.json`, or the `callers` field already computed
   per ticket in `audit/pipeline/tickets.json`).
2. Low-coupling, few/unambiguous callers → safe to convert now.
3. High-coupling (many or ambiguous callers) → write tests first (see `tests/README.md` /
   `tests/TenantTestCase.php` for the project's test infra), then convert. Don't change a
   widely-called signature without a safety net.

A signature change with no tests and a large blast radius is exactly the risk this codebase's
phase-one "keep `$request` for now" decision was made to avoid — don't reintroduce it while trying
to fix it.

If achieving a real improvement seems to require changing a signature beyond what was actually
asked for — not the extraction/hardening itself, but an unrelated widening of scope — say so
explicitly and ask before doing it. Don't silently widen scope past what the task called for.

## 6. The same bug at multiple call sites gets one shared fix, not N inline patches

If a grep for a pattern turns up the same logic (correct or buggy) duplicated across several call
sites — several Jobs resolving "the" tenant the same hardcoded way, several controllers building an
uploaded filename the same unsafe way — the fix is a single shared, documented method that every
call site is updated to call, not the same fix pasted into each site individually. Duplicated fixes
drift the same way duplicated bugs did: the next person who touches one copy has no reason to know
the other N exist.

Where the shared method lives follows the normal rule: a Service, not a Controller — even if the
duplicated logic previously lived in a Controller (e.g. next to an existing static helper). Check
for a Service that already owns the concern before creating a new one; only add a new Service file
if nothing existing fits.

Caution the other direction too: don't force unrelated logic into a shared helper just because it
looks similar today — that couples code that should be free to diverge. Only consolidate when the
duplicated blocks are actually the same concept (the same bug, the same rule being applied), not
just superficially similar structure.

### Worked examples (both from the same audit pass)

**~17 Jobs, same hardcoded tenant resolution.** `Courtier::where('active', 1)->first()->id` and
`Courtier::find(1)->id // PROD = 1 / LOCAL = 3` were duplicated inline across ~17 Job classes — a
HARDTENANT finding, not fixable in general (there's no caller to tell a cron-dispatched Job which
tenant to act on), but the duplication itself was fixable. One method now owns it:

```php
// App\Services\TenantConnectionService
public static function resolveDefaultActiveCourtierId(): int
{
    return Courtier::where('active', 1)->first()->id;
}
```

Every Job's `handle()` calls this instead of repeating the query. Note what did *not* change:
`Kernel.php`'s `schedule()` still has zero queries in it, and Job constructors still take no
required param — the fix only collapses 17 copies of the same lookup into one, it doesn't move the
lookup somewhere new.

**~12 controllers, same unsafe uploaded-filename construction.** A base64-upload flow appeared
repeatedly as `str_replace(' ', '', "imported" . time() . $request->filename)` (or a
`substr(time(), 5)` variant) — the client-supplied filename was trusted for both the file's
extension and as a raw path component, with no traversal or extension enforcement. Consolidated
into one method on the Service that already owns generic file read/write concerns:

```php
// App\Services\FileReadWriteService
public static function sanitizeUploadedFilename(string $rawFilename, string $extension, string $prefix = 'imported'): string
{
    $safeBaseName = basename($rawFilename);
    $safeBaseName = pathinfo($safeBaseName, PATHINFO_FILENAME);
    $safeBaseName = preg_replace('/[^\w\-]/', '_', $safeBaseName);
    return $prefix . '_' . $safeBaseName . '.' . ltrim($extension, '.');
}
```

Each call site kept its own prefix convention (`'imported' . time()` vs `'imported' . substr(time(), 5)`)
and its own already-detected `$extension` (from the real decoded content, never from
`$rawFilename`) — only the unsafe part, building the actual filename string, was centralized.

## 7. Pre-refactor checklist — a manual backstop, not a replacement for the audit

The pipeline (`audit/pipeline/*.py`) is the authoritative check and catches more than a human
scanning by eye ever will. This list exists for the gap the pipeline can't close: auditing or
refactoring a file without running the pipeline first, or between scans. It is a starting point,
not a ceiling — do not treat a file as clean just because it passes every line below.

- **N1** – DB call inside a loop → batch/eager-load instead.
- **AUTHZ** – action/record reachable with no permission or ownership check.
- **RAW** – `DB::raw`/`whereRaw`/`orderByRaw`/`selectRaw` with a request-derived value interpolated in.
- **TX** – multiple related writes not wrapped in `DB::transaction()`.
- **TXIO** – a `DB::transaction()` span containing an external call (`Http::`, `Mail::`,
  `Storage::`, `ftp_*`, a queue `dispatch()`). Two problems: row locks are held for the length
  of a network round-trip, and a rollback cannot undo what the other system already did. Ask
  what is left wrong if the transaction aborts after the call succeeded - if the answer is more
  than "nothing, it's idempotent", the transaction must not span the call. Do the call first and
  open a short transaction to record the result, or use `dispatch()->afterCommit()`. A write that
  mirrors a completed external action is a resume marker: it must commit as it goes, not at the
  end of a batch. See `handoffs/Audit-TX/2026-08-26-tx-sarbacanecontroller.md`.
- **UNBOUND** – query with no limit/pagination on a potentially large table.
- **LONG** – method too long to review as one unit (extract).
- **PARAMS** – 6+ loose scalar params → DTO (see rule 4).
- **NULLDEREF** – `->prop`/`->method()` on something that can be null.
- **NEST** – deep if/foreach nesting → guard clauses / extraction.
- **GOD** – class doing too many unrelated things.
- **CPX** – cyclomatic complexity too high to reason about safely.
- **UNFILTERED** – whitelist missing on `orderBy`/`whereIn`/dynamic column or table name.
- **HARDTENANT** – tenant resolved by guessing (`Courtier::where('active',1)->first()`) instead of an explicit id.
- **EXTFETCH** – external HTTP call with no timeout/retry/error handling.
- **SQLI** – request input reaching raw SQL without cast/whitelist/binding.
- **LIKEWILD** – request input interpolated into a `LIKE '%...%'` with no escaping.
- **DEBUG** – `dd()`/`dump()`/`var_dump()` left in.
- **IDOR** – request-supplied id used in a lookup with no scope tying it to the caller.
- **MASSASSIGN** – fillable/guarded gap allowing unintended mass assignment.
- **SWALLOW** – catch block that silently discards the exception.
- **UPLOAD** – user-uploaded file saved with no mime/size/extension validation.
- **PHPCOUNT** – `count()`/`sizeof()` on a value that isn't reliably countable.

## 8. Auditing a file or module with this skill

This applies whenever backend code is being audited — including code you have just changed
yourself. It is not limited to sessions explicitly invoked to "audit a file": a refactoring session
audits its own output before the PR opens (rule 9).

Work through the checklist in rule 7, but do not stop
there — apply the same judgment a manual code review would, and raise anything suspicious even if
it doesn't map to one of the codes listed. Stay scoped to the file/module being audited — never
search the rest of the codebase for other occurrences; that's the lead's job during audit review,
not the developer's.

For each finding:

1. Present it to the developer with the file/line and a one-line reason, same as an audit ticket.
2. Wait for the developer to confirm it's real before treating it as one — a pattern can look like
   a known code and still be a false positive in context.
3. If confirmed false positive: add an explanatory comment in the code (see existing examples in
   `CommissionController.php`/`TicketService.php`), and add the entry directly to
   `audit/pipeline/suppressions.json` (same shape as existing entries — file, method, codes, kind,
   reason, verified date). This file is tracked in git specifically so these additions surface in
   the PR diff for the lead's review — don't treat "added to the file" as "approved."
4. If confirmed and the issue isn't one of the codes in rule 7: ask the developer whether to add it
   to the checklist as a new bullet.
5. If the confirmed issue looks like it could be systemic (the same mistake, not this specific
   instance): note that in one line for the lead — e.g. "this pattern may exist elsewhere in the
   codebase, worth checking during the audit." Do not search for other occurrences and do not
   write a new detector — that decision and that work belong to the lead, not the developer's
   refactoring session.

## 9. Second pass — auditing your own changes before the PR

A refactor is not finished when the tests pass. Before the PR opens, run rule 8 again on the code
**as it now stands** — not on the original, and not only on the diff: a problem can live in the
result without appearing in the changed lines.

Two outputs.

**a. A before/after measurement for every finding claimed as cleared**, in the PR description. The
metric follows from the finding itself. Measure the whole feature, not the part that got smaller:
extracting a block does not clear `LONG` if the extracted method is still long, and a
`DB::transaction` closure gives back the nesting level guard clauses removed.

**b. Anything new** — whether the change introduced it or the first pass missed it. A finding that
already existed in the base still counts if the change altered where it is reachable from: a lookup
hoisted out of a loop for `N1` can move a null dereference out of the conditional that used to
guard it.

Then remind the developer to have the diff reviewed in a fresh session — a session cannot re-judge
what it just decided.
