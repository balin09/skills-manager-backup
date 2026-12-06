---
name: crmecg-refactor
description: Refactor existing CRMECG code (Laravel/PHP backend, Vue 2 Options API frontend) to improve readability, maintainability, and performance without changing external behavior. Use this whenever the user asks to refactor, clean up, simplify, tidy up, reduce complexity in, or optimize a function, method, controller, service, model, or Vue component in this codebase — even if they just paste a code block and say something like "can this be cleaner" or "this feels messy." Also use when a PR review flags a function as too long, too nested, or duplicated, and the user wants it fixed in place. Always cross-check against CLAUDE.md (Babel v6 constraints, mysql/mysql2 tenant rules, French-language user-facing strings, permission slugs) before proposing changes — do not treat this as a generic style-fixer for arbitrary codebases.
---

# CRMECG Code Refactor

Refactor a function, method, or component in the CRMECG codebase — a multi-tenant Laravel 12 / PHP 8.4
CRM with a Vue 2 (Options API, Babel v6) frontend — while keeping its external behavior identical.

The point of this skill isn't generic "clean code" advice. CRMECG has specific constraints (an aging
Babel toolchain that breaks on modern JS syntax, three separate DB connections that must never be
conflated, French-facing strings mixed with English code) that make naive refactors actively dangerous.
A refactor that looks like an improvement in isolation — `?.` chaining, a `mysql2` query without
initializing the tenant connection, an English validation message — can break production. Treat
correctness against these constraints as more important than elegance.

## Before touching anything

1. **Read the project's `CLAUDE.md`** if one exists in the repo root (or wherever the user points you).
   It is the source of truth and may have evolved since this skill was written — its rules win over
   anything below if they conflict. If there's no `CLAUDE.md`, fall back to the reference files bundled
   with this skill (`references/php-laravel-standards.md`, `references/vue-frontend-standards.md`),
   which capture CRMECG's standards as of when this skill was created.
2. **Identify the language/layer** — PHP (controller/service/model) or Vue (component) — and load the
   matching reference file below for the specific traps to check for.
3. **Confirm the non-negotiable constraint**: the function signature, parameter list, and return shape
   must be byte-for-byte identical afterward. Anything calling this function should not need to change.
   If achieving a real improvement seems to require a signature change, say so explicitly and ask before
   doing it — don't silently widen scope.

## Refactor loop

1. **Read the target file(s) in full**, not just the pasted snippet — surrounding context (imports,
   sibling methods, how the function is called elsewhere) often reveals constraints a snippet alone
   hides, e.g. a tenant connection already initialized by a caller, or a pattern repeated across
   sibling methods that should stay consistent.
2. **Diagnose before rewriting.** Cognitive complexity, duplication, unclear naming, and inefficient
   patterns (row-by-row loops that could be a query, repeated DB round-trips, N+1 queries) are the
   usual targets. Note *why* each one hurts — that reasoning is what goes in your explanation later.
3. **Apply the fix directly with Edit** (not just a chat code block) — this project's convention is
   that refactors land in the actual file. Prefer small, well-named private/helper methods over one
   giant method when it separates distinct concerns (validation, DB access, transformation), but don't
   fragment a simple function into helpers just to look tidy — extra indirection has a cost too.
4. **Re-check against the constraints in step "Before touching anything"** before finishing: no
   Babel-incompatible syntax if it's Vue, correct connection handling if it's PHP touching tenant data,
   English-only code/comments with French-only user-facing strings, permission checks via slug (never
   hardcoded `profil_id`), no raw input into `orderBy`/`whereIn`/raw SQL.
5. **Write a short explanation** (not a wall of text) covering: what was wrong, what changed, and which
   specific CLAUDE.md/reference rule motivated each non-obvious change. Skip explaining changes that are
   self-evidently better (e.g. a clearer variable name) — focus on the ones a reviewer would ask "why."

## Reference files

- `references/php-laravel-standards.md` — connection handling (mysql/mysql2/mysqlTarificateur), tenant
  connection init pattern, controller/service/FormRequest boundaries, permission/policy layering,
  pivot table semantics, validation rules.
- `references/vue-frontend-standards.md` — Babel v6 syntax restrictions (the concrete list of what
  breaks the build), Options API conventions, permission checks via `currentUser.can()`, component
  registration/lazy-loading, scoped CSS conventions.

Read the relevant one before refactoring — don't rely on memory of what's in them, since the user's
actual `CLAUDE.md` (checked in step 1) is authoritative and may have moved on.

## What "improvement" means here

Readability and maintainability, not cleverness. A CRMECG maintainer six months from now, unfamiliar
with this specific change, should be able to read the refactored code and immediately see what it does
and why. That means: descriptive names over comments explaining *what* code does (comments here are
reserved for *why*), flat control flow over deep nesting, one clear responsibility per method, and
removing duplication *only* when the duplicated blocks are actually the same concept (don't force
unrelated logic into a shared helper just because it looks similar today — that couples things that
should be free to diverge).

Performance-wise, the biggest wins in this codebase are usually: replacing row-by-row loops with a
single query/bulk operation, avoiding repeated tenant-connection setup calls, and eliminating N+1 query
patterns — not micro-optimizations of already-fast PHP/JS.