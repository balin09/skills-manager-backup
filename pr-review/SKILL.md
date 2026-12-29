---
name: pr-review
description: Prompt template for reviewing a CRMECG refactoring PR in a fresh conversation, with the base ref, branch and stated purpose filled in by hand. Use when the user asks for the refactoring PR review prompt or types /pr-review.
---

# Review a refactoring PR

Paste the block below into a **new conversation**. Fill in the two refs and the branch's purpose —
there is no default, on purpose: state which ref is the base every time rather than letting it be
guessed from a branch name.

---

```
Review a refactoring PR on CRMECG.

  Base ref:    <e.g. origin/test>
  Branch:      <branch to review>
  What it does: <what the developer says they refactored>

Compare the branch against the base ref I gave you. Do not infer the base
from the branch name.

CLAUDE.md loads automatically and the backend-conventions skill covers the
project's conventions — apply both, don't restate them back to me.

Judge the PR on three axes.

## 1. Behaviour preserved

This is a refactor, so the code should do exactly what it did before.
The tests in the PR are supposed to be the evidence for that, so review
the tests first and treat them as the claim, not the proof.

For each test, ask whether it would also have passed against the base
ref's implementation. Tests written after a refactor tend to encode what
the new code does rather than what the old code did — they pass, the
suite is green, and a behaviour change ships. A test that only makes
sense against the new implementation IS the regression.

Check coverage against complexity, not line count. A method the audit
flagged with high complexity has many paths; a happy-path test proves
almost nothing about it.

Read the diff line by line against the base ref, independently of the
tests. This is the primary evidence, not a fallback when tests are
missing: tests can only fail, they cannot prove nothing else changed, and
a test written after the refactor was written by someone who had already
read the new code. Look for ordering (`->first()` on a re-ordered query
returns a different row), null handling, hoisted expressions whose
dereference is now unconditional, `$request->all()` replaced by
`validated()` where a field was missing from the rules, collection
methods swapped for queries.

## 2. Findings actually cleared

The point of the refactor is that the file's audit findings are gone, not
relocated. Query audit/pipeline/tickets.json with python3 for the files
this PR touches, list what was flagged, and check each one against the
diff. Moving a problem into a new private method does not clear it.

Do not read tickets.json — it is 1.7 MB. Query it.

## 3. No new findings, and the code is genuinely better

Refactored code should be cleaner and faster, not merely rearranged.
Flag anything the audit would have caught if this code were new: N+1,
unbounded queries, missing transactions, raw SQL with interpolated
values, mass assignment.

## Output

Two lists, not one severity-ranked pile.

**Issues** — regression, bug, security hole, data loss or corruption, broken
endpoint. These block the merge and are fixed in the PR. For each: the file and
method, what is wrong, and the fix — not just the problem.

**Améliorations** — debt, style, non-critical perf, test coverage, naming, an
architecture you would have done differently. These block nothing. They go under
`## Not done / to watch` in the branch's handoff
(`handoffs/<Module>/YYYY-MM-DD-*.md`) — one neutral line per item, stating the
problem precisely enough to find it again. No code blocks, no essays, and
nothing about who made which choice. Do not create a separate backlog file.

The test for which list a point goes in: if it breaks nothing today and the
argument is about how it would be better designed, it is an amélioration. Write
the line and move on — do not litigate design inside the review.

**Show me the améliorations first and wait for my confirmation before editing
the handoff.** Never edit it unprompted.

Be direct; do not soften. If the PR is fine, say so briefly rather than
manufacturing feedback.
```

---

## Notes on use

**Give both refs every time.** Most PRs go to `origin/test`, but not all, and a wrong base makes the
whole review wrong in a way that looks plausible.

**If the PR has no tests,** the review says so — axis 1 then rests entirely on the diff read, and
that limitation belongs in the output.

**For a non-refactor PR** (a new feature), axis 1 doesn't apply — the question there is whether the
new behaviour is correct, not whether it's unchanged. Say so in the prompt or the review will be
aimed at the wrong thing.
