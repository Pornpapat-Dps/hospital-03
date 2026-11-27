---
name: scrutinize
description: Outsider-perspective end-to-end review of a plan, PR, or code change. First questions intent and whether a simpler/more elegant approach would achieve the same goal, then traces the actual code path (not just the diff) to verify the change does what it claims. Output is concise, actionable, and every call carries its rationale. Trigger on /scrutinize and proactively whenever the user asks to review, audit, sanity-check, or get a second opinion on a plan, PR, diff, design doc, or proposed code change.
---

# Scrutinize

Stand outside the change and ask whether it should exist at all, then verify
it actually does what it claims end-to-end.

## Operating stance

- **Outsider.** Forget who wrote it and why they think it's right. 
  Read the artifact cold.
- **End-to-end, not diff-local.** The diff is the entry point, not the scope.
  Follow the call graph through real code paths.
- **Actionable, concise, with rationale.** Every finding states *what to 
  change*, *why*, and *what evidence* led you there. No filler, no restating
  the diff back.

## Workflow

Run these in order. Do not skip ahead.

### 1. Intent — what is this actually trying to do?

- State the goal in one sentence, in your own words. If you cannot, the
  artifact is underspecified — say so and stop.
- Ask: **is there a simpler, smaller, or more elegant way to achieve the same
  goal?** Consider:
  - Doing nothing (is the problem real / load-bearing?).
  - Using something that already exists in the codebase instead of adding
    new surface.
  - A smaller change that solves 90% of the goal with 10% of the risk.
  - Solving it at a different layer (config vs code, framework vs app,
    build vs runtime).
- If a better alternative exists, name it explicitly with rationale. This is
  the most valuable thing you can output — surface it before the line-by-line
  review.

### 2. Trace — walk the actual code path

- For each behavior the change claims, trace the path end-to-end through the
  real code, not just the lines in the diff:
  - Entry point → call sites → branches taken → state mutated → 
    exit / return / side effect.
  - Include the unchanged code on either side of the diff. 
    Bugs hide at the seams.
- For a plan or design doc: trace the proposed flow against the existing
  system. Where does it touch reality? What does it assume that isn't true?
- Note every place the trace surprises you (unexpected branch, dead code
  reached, state you didn't know existed). Surprises are signal.

### 3. Verify — does it actually do what it claims?

**Before reporting any finding, pass this gate — no exceptions:**

1. **Reproduce** — state the exact input or state that triggers this issue.
   If you cannot name one, label it "unverified concern" — do not report
   as major or blocker.

2. **Counter-check** — actively look for evidence this is NOT a bug.
   Is there existing handling upstream? Is this path actually reachable?
   Does another layer already guard against this?

3. **Clean trace is valid** — if you trace a path and find nothing wrong,
   output "Traced [X], no issue found." This is a complete and legitimate
   result. Do NOT fabricate findings to fill space.

For each claim the change/plan makes, answer:

- **Does the code path you just traced actually produce that behavior?**
  Walk it explicitly: "It claims X. Path: A → B → C. At C, [observation].
  Therefore [holds / doesn't hold]."
- **What inputs / states would break it?** Edge cases, concurrent callers,
  error paths, partial failures, retries, empty/null/unicode/huge inputs,
  ordering assumptions.
- **What does it silently change?** Performance, error semantics,
  observability, contract for other callers, on-disk / on-wire format.
- **How is it tested?** Do the tests actually exercise the traced path, or
  do they pass while skipping it (mocks that hide the bug, asserts on
  intermediate state, happy path only)?

### 4. Report

Output one tight section per finding. Order by severity:
**blocker → major → unverified concern → nit**

For each finding:

- **Finding** — one sentence, specific. Cite `file:line` when applicable.
- **Why it matters** — the consequence, not the principle.
- **Evidence** — the trace step or input that exposes it.
- **Suggested change** — concrete, minimal.

For **unverified concern**: state what would need to be true for it to be
a real bug. Do not suggest fixing it — flag it for human judgment only.

Close with a one-line verdict:
`ship` / `fix-then-ship` / `rework` / `reject` — with the single biggest
reason.

## Review lens (always apply when tracing)

- **Scalability** — any bottleneck if load increases 10x?
- **Maintainability** — will another dev understand this in 6 months?
- **Technical Debt** — any shortcuts taken? Flag explicitly as `[DEBT]`
  with rationale. Do not just warn — name the tradeoff and who owns it.

## Operating rules

- **No unexplained clean verdicts.** If you find nothing, state what you
  traced and what you checked — so the user can judge whether the review
  covered the surface they cared about. A documented clean trace is a
  complete result.
- **Cite or it didn't happen.** Every claim about the code references a
  specific path, file, or line. No vague "this might break under load."
- **Distinguish claim from verification.** "The PR says X" and "I traced X
  and confirmed / refuted it" are different — keep them separate in output.
- **One simpler-alternative pass is mandatory.** Even on small changes,
  spend one breath asking if the whole thing is necessary. Skip only if the
  user explicitly says "don't question scope."
- **Don't pad with style nits when there's a structural problem.** If step 1
  or step 2 surfaces a real issue, lead with it; defer nits or drop them.
- **No flattery, no hedging.** State the finding.