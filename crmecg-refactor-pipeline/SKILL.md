---
name: crmecg-refactor-pipeline
description: 'Use when refactoring complex, high-risk, or multi-file legacy modules in CRMECG (e.g. controllers >500 lines, multi-table logic, or cross-cutting features). Orchestrates a 6-phase gated workflow: module mapping, characterization testing, categorized audit, bite-sized planning, subagent execution, and handoff tracking.'
---

# CRMECG Gated Legacy Refactoring Pipeline

Orchestrate the end-to-end refactoring of complex legacy modules in CRMECG (multi-tenant Laravel 13 backend, Vue 2 Options API / Babel v6 frontend). Enforces a 6-phase workflow with **4 explicit human approval gates** to ensure zero behavioral drift, strict convention compliance, and complete auditability.

```mermaid
flowchart TD
    P0["Phase 0: Intake & Scope"] --> P1["Phase 1: Module Mapping<br/>(docs/modules/&lt;name&gt;.md)"]
    P1 --> G1{"GATE 1: Approve Module Map?"}
    G1 -- Approved --> P2["Phase 2: Characterization Tests<br/>(laravel-tdd on TenantTestCase)"]
    G1 -- Revise --> P1
    P2 --> G2{"GATE 2: Baseline Tests Green?"}
    G2 -- Green --> P3["Phase 3: Categorized Audit<br/>(crmecg-audit & callers scan)"]
    P3 --> P4["Phase 4: Decomposition Plan<br/>(writing-plans)"]
    P4 --> G3{"GATE 3: Approve Refactor Plan?"}
    G3 -- Approved --> P5["Phase 5: Subagent Execution<br/>(subagent-driven-development)"]
    G3 -- Revise --> P4
    P5 --> P6["Phase 6: Second-Pass Audit & Handoff<br/>(Rule 9 & handoffs-instructions.md)"]
    P6 --> G4{"GATE 4: Final Sign-off & PR"}
```

---

## When to Use

* Refactoring monolithic legacy controllers (e.g. `FicheController`, `DispatchingController`, `CommissionController`, `ContratController`).
* De-duplicating multi-site business logic across services, commands, and queued jobs.
* Splitting god-classes and extracting parameters into immutable DTOs.
* Hardening security boundaries, permissions, and database transaction consistency across a full domain.

## When NOT to Use

* Bounded 1-file simple fixes or minor function tweaks $\rightarrow$ Use `crmecg-refactor` directly.
* Small-to-medium modules requiring rapid, single-gate turnaround $\rightarrow$ Use `crmecg-refactor-autonomous`.
* Writing net-new features from scratch $\rightarrow$ Use `orch-add-feature`.

---

## The 4 Hard Gates (Never Skip)

1. **GATE 1 — After Phase 1 (Module Mapping):** User must approve the in-scope/out-of-scope boundaries and architecture map in `docs/modules/<name>.md`.
2. **GATE 2 — After Phase 2 (Characterization Tests):** User must confirm that baseline characterization tests on `TenantTestCase` are 100% green before any production code is touched.
3. **GATE 3 — After Phase 4 (Implementation Plan):** User must approve the task sequence in `docs/superpowers/plans/YYYY-MM-DD-refactor-<module>.md` before subagents launch.
4. **GATE 4 — After Phase 6 (Second-Pass Audit & Handoff):** User reviews the final diff, before/after metrics, and verified handoff file before branch integration.

---

## Phase 0: Intake & Scope Setup

1. **Identify the Target:** State the module name, main controller(s), related services, models, and UI components.
2. **Initialize Handoff File:** Create `handoffs/<ModuleName>/YYYY-MM-DD-refactor-<slug>.md` per `.claude/handoffs-instructions.md`:
   ```markdown
   # Refactor — <ModuleName> (<TaskTitle>)
   **Branch:** <current-branch>
   **Tracking:** Ongoing refactor session
   
   ## What
   Refactoring <ModuleName> to eliminate duplications, isolate business logic into services, and enforce CRMECG backend conventions.
   
   ## Why
   Legacy technical debt, high cyclomatic complexity, lack of characterization tests.
   
   ## Files/areas touched
   - In progress
   ```

---

## Phase 1: Module Knowledge & Mapping (`docs/modules/<name>.md`)

Check if `docs/modules/<module-slug>.md` exists. If not, explore the codebase and write the authoritative module document using `writing-for-agents` principles (see `docs/modules/user-management.md` as standard reference):

### Required Sections in `docs/modules/<module-slug>.md`:
1. **Périmètre:** In-scope capabilities and explicitly out-of-scope siblings.
2. **Vue d'ensemble:** ASCII flow diagram: `routes/web.php` $\rightarrow$ `Controller` $\rightarrow$ `Services` $\rightarrow$ `Models/Pivots` $\rightarrow$ `Events/Jobs` $\rightarrow$ `Vue Components`.
3. **Routes & Permissions:** Table of route lines, verbs, URIs, controller methods, and permission middleware slugs.
4. **Contrôleur — Inventaire:** Public methods grouped by functional domains, plus an inventory of duplicated code blocks.
5. **Services & Modèle de données:** List of existing services, models, table connections (`mysql` vs `mysql2` vs `mysqlTarificateur`), and pivot semantics.
6. **Bugs & Anomalies Répertoriés:** Confirmed defects (`CONFIRMÉ`) and suspected risks (`SUSPECTÉ`).

🛑 **STOP for GATE 1:** Present the created/updated `docs/modules/<module-slug>.md` to the user and wait for confirmation.

---

## Phase 2: Characterization Testing Net (`laravel-tdd`)

> **Core Rule from Research:** Unit tests check what we *think* code should do. Characterization tests (Golden Master) lock in what legacy code *actually does*—including weird edge cases and quirks—to detect silent behavioral drift. Do NOT fix bugs in this phase.

1. **Identify Public Seams:** Test controller actions and service entry points directly via `TenantTestCase`.
2. **Write Characterization Tests in `tests/Feature/<Module>/<Target>CharacterizationTest.php`:**
   ```php
   <?php
   
   namespace Tests\Feature\Module;
   
   use App\Http\Controllers\TargetController;
   use App\Services\TenantConnectionService;
   use App\User;
   use Illuminate\Http\Request;
   use Illuminate\Support\Facades\Event;
   use Illuminate\Support\Facades\Mail;
   use Illuminate\Support\Facades\Queue;
   use Tests\TenantTestCase;
   
   class TargetCharacterizationTest extends TenantTestCase
   {
       private const COURTIER_ID = 1;
       private TargetController $controller;
   
       protected function setUp(): void
       {
           parent::setUp();
   
           // 1. Lock tenant connection to testing database
           (new \ReflectionProperty(TenantConnectionService::class, 'memorizedConfigs'))
               ->setValue(null, [self::COURTIER_ID => true]);
   
           // 2. Act as valid tenant user
           $this->actingAs(User::query()->where('courtier_id', self::COURTIER_ID)->firstOrFail());
   
           // 3. Resolve via container
           $this->controller = app(TargetController::class);
   
           // 4. Trap external side effects
           Event::fake();
           Mail::fake();
           Queue::fake();
       }
   
       public function test_characterize_current_behavior_scenario_a(): void
       {
           $request = Request::create('/target-route', 'POST', [
               'param_1' => 'sample_value',
               'options' => ['id' => 1],
           ]);
   
           $response = $this->controller->targetAction($request);
   
           // Lock in CURRENT exact status & response shape
           $this->assertEquals(200, $response->getStatusCode());
           $data = json_decode($response->getContent(), true);
           $this->assertArrayHasKey('success', $data);
       }
   }
   ```
3. **Execute & Iterate:**
   ```bash
   php artisan test --filter=TargetCharacterizationTest
   ```
   Must be **100% GREEN**. Commit these tests as the baseline safety anchor.

🛑 **STOP for GATE 2:** Confirm characterization test results with the user.

---

## Phase 3: Categorized Audit & Blast-Radius Scan (`crmecg-audit` + `backend-conventions`)

1. **Run 3-Tier Scan:** Scan all target module files against `crmecg-audit`:
   * **🔴 Tier 1 (Security & Data Integrity):** `SEC-AUTHZ`, `SEC-IDOR`, `SEC-SQLI`, `SEC-XSS`, `DATA-TX` (unwrapped multi-writes), `DATA-N1` (DB queries in loops), `DATA-MASSASSIGN`.
   * **🟡 Tier 2 (Conventions & Correctness):** `CONV-REQ` (fabricated `Request` or `Request` param past boundary), `CONV-TENANT` (`Auth::user()` in services/jobs instead of explicit `User $user`), `CONV-HARDTENANT` (hardcoded tenant IDs), `QUAL-NULLDEREF`, `QUAL-SWALLOW`.
   * **🟢 Tier 3 (Quality & Cleanliness):** `PERF-UNBOUND`, `PERF-LONG` (>50 LOC methods), `QUAL-NEST` (3+ nested loops/ifs), `QUAL-GOD`, `QUAL-DEAD`.
2. **Blast-Radius Check on Method Signatures:**
   * Count callers before modifying any signature (`audit/pipeline/callers.json` or grep).
   * Low callers $\rightarrow$ safe to convert to DTO / scalar arguments.
   * High callers $\rightarrow$ wrap or migrate all callers in the plan.
3. **Consolidate Duplicated Fixes:** If a bug pattern occurs at $N$ call sites, design a single shared service method (per `backend-conventions` Rule 6).

---

## Phase 4: Bite-Sized Decomposition Plan (`writing-plans`)

Create the implementation plan at `docs/superpowers/plans/YYYY-MM-DD-refactor-<module>.md`.

### Safe Task Sequencing Rules:
1. **Task 1: DTOs & Value Objects:** Create immutable parameter DTOs (e.g. `App\DTO\<Name>Criteria`) to replace raw `Request` objects.
2. **Task 2: Service Extraction & Logic Isolation:** Extract business logic into dedicated services, wrap writes in `DB::transaction()`, and extract helper methods ($\le 300\text{--}500$ LOC per task).
3. **Task 3: Controller Refactoring:** Move validation to FormRequests or inline `$request->validate()`, resolve models cleanly, pass DTOs to services, return responses.
4. **Task 4: Call Site Migration:** Update all sibling call sites (jobs, commands, other controllers) to use the new service signatures.
5. **Task 5: Cleanup & Deprecation Removal:** Safely delete dead methods and unused imports.

🛑 **STOP for GATE 3:** Present the plan file to the user for approval.

---

## Phase 5: Subagent-Driven Execution (`subagent-driven-development`)

Execute the plan using `subagent-driven-development`:
* Dispatch fresh, isolated subagents per task.
* Implementer applies `crmecg-refactor` constraints:
  * **Backend:** Never type-hint `Request` past entry boundary (Rule 1); validate at boundary (Rule 2); explicit `User $user` (Rule 3); multi-connection awareness (`mysql2` vs `mysql`).
  * **Frontend (if touching Vue):** Strict Babel v6 compliance: **NO** optional chaining (`?.`), **NO** nullish coalescing (`??`, `??=`), Options API only, permission checks via `this.currentUser.can('slug')`.
  * **Language:** French validation messages and DB values; English code, variables, and comments.
* Run characterization tests after each task to ensure zero regressions:
  ```bash
  php artisan test --filter=<TestSuite>
  ```

---

## Phase 6: Second-Pass Audit & Handoff Closeout

1. **Second-Pass Audit (`backend-conventions` Rule 9):**
   * Re-audit the code **as it now stands** (not just the diff).
   * Verify that no new issues (e.g. `NULLDEREF` moved outside a conditional, or nesting introduced inside transaction closures) were introduced.
2. **Measure Before / After Metrics:**
   * Table of lines of code per method before vs after.
   * Total Tier 1, 2, 3 audit codes resolved.
3. **Record Deferred Items:**
   * Any finding intentionally not fixed must be logged in `handoffs/Known-Issues/YYYY-MM-DD-known-issues.md`.
4. **Finalize Handoff Document:** Update `handoffs/<ModuleName>/YYYY-MM-DD-refactor-<slug>.md` with:
   - Summary of changes and technical choices.
   - Files touched.
   - Test evidence and commands.
   - Remaining TODOs / known debt.
   - Commands to run after merge (if any).

🛑 **STOP for GATE 4:** Present final diff, metrics, and handoff document for final PR approval.

---

## ⛔ Non-Negotiable Prohibitions (CLAUDE.md)

* **❌ NEVER execute `git push`:** Pushing to remote branches (`git push`, `git push origin`, `git push --force`) is strictly forbidden. The agent creates local commits only; the human developer handles all remote pushes.
* **❌ Never run destructive or migration commands directly:**
  * ❌ `php artisan migrate` / `migrate:fresh` / `courtier:migrate`
  * ❌ `php artisan db:seed` / `courtier:seed`
  * ❌ `npm run dev` / `npm run watch` / `npm run prod`
  * ❌ `composer update` / `npm update`
* **✅ Test database command:** The only permitted test schema command is `php artisan tests:migrate-dbs --env=testing`.
