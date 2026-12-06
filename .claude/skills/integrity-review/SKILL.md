---
id: 5
name: integrity-review
description: End-of-change integrity pass for contracts, invariants, dead code, shims, and behavior the change affects, plus browser validation of an implemented UI — a route, component, state, interaction, or viewport, with Playwright when available. Use when wrapping up an implementation, reviewing integrity, adding a new dependency, or for confira no navegador, check this interaction, confira no mobile, or compare the app with the board. Not security review, Bugbot, commits, pinned-dep upgrades, whole-repo refactors, in-file spacing (code-style), module layout (code-architect), or rewriting AGENTS maps.
---

# Integrity review

Check the change, in proportion to its risks, against the requirements and contracts that apply. Remove residue it left behind. Verify the behavior it implemented.

A small diff, a short function, or a green suite does not justify keeping a confirmed defect. This pass does not impose a universal style, size limit, or architecture, and it does not turn wrap-up into a general refactor.

For current vendor UI or changelog facts, use `$research-coding-agents` in-session — not this skill.

## When to use

- End of an implementation ("no final", "revisa o que foi feito", wrap-up, integrity review)
- Analysis only ("só analisa", "não edita"): report findings; do not edit
- Adding a library, framework, SDK, CLI, runtime, or other dependency the repo does not already declare — run **only** New dependencies in [references/checks.md](references/checks.md), then continue the feature
- Checking an implemented interface in the browser — fidelity to a board, use, responsiveness, or regression — follow [UI in the browser](#ui-in-the-browser)
- "integrity-review", "review de integridade", "codigo morto", "residuos", "shim", "alias", "wrapper", "legado", "docs desatualizadas", "versao antiga", "lib desatualizada", "teste obsoleto", "idempotencia", "concorrencia"

Not for: security review, Bugbot, commits (`$git-commit`), push / PRs / CI (`$github-workflow`), catalog skill authoring (`$skill-creator`), rewriting project harness maps (`$agent-map`), writing a README from scratch (`$write-readme`), upgrading dependencies the repo already pins, in-file spacing as the task (`$code-style`), or choosing module layout as the task (`$code-architect`). Do not turn this into a whole-repo cleanup or a dependency-upgrade pass unless the user asked for that scope. The full pass is wrap-up. The dependency section alone is the mid-feature path.

## Scope

Default scope is the task diff and the dependencies it directly affects: callers, tests, configuration, and existing docs.

```bash
git status
git diff
git diff --stat
```

Include untracked files the implementation added. With no git diff, use the files edited in this session. For a PR, review its diff against the base (`git diff <base>...HEAD`). For a UI check, the named route, component, state, or interaction is the scope; a diff is not required.

Requirements come from what the task came from: the user's request, the Issue and its acceptance criteria, the plan or spec, the product doc, and the decision records the change touches (`$code-architect` reads those for structural changes). Read only the ones that apply. When none exists, the request is the requirement.

Widen the search when that is what it takes to understand a guarantee or to demonstrate a problem. Reading a file does not authorize refactoring it. Keep any history search to the evidence that question needs, and say when the origin of a failure cannot be determined.

Classify each issue:

| Class | Meaning |
| --- | --- |
| Introduced | This change created it |
| Made relevant | It was already there, and this change now depends on it or exposes it |
| Unrelated | Pre-existing, and this task does not rely on it |

Fix confirmed problems inside the authorized implementation, including a pre-existing defect this change made relevant. Report anything outside that scope, a contract change the task did not authorize, or a product decision the task does not settle. For each report, state the consequence and the smallest sufficient fix.

## Proportionality

Name the behavior that changed and the risks that behavior actually has. Then open [references/checks.md](references/checks.md) and apply only the sections those risks need.

Transactions, idempotency, concurrency, audit, integrations, and query shape apply when the affected flow involves them. A one-line copy change does not need those sections. Drop inapplicable items internally. They do not appear in the report, and they are not findings.

## UI in the browser

A request such as "confira o modal de importação no mobile" or "veja se Editar também seleciona a linha" is a complete, standalone scope. Run only that check: no diff, no mobile board, and no general code review needed.

Read [references/ui-validation.md](references/ui-validation.md) and choose the evidence from the question: visual fidelity against a comparable reference, use, responsiveness, or regression. Prefer Playwright when available.

A review request ends with findings and evidence. An implement-and-validate request also fixes verified differences in scope and repeats the affected path. Evidence already gathered in the same flow for the same version and scenario is reused; checks a later change can affect are repeated.

## Other skills

This review identifies the problem, bounds the correction, and verifies the result. When a specialist skill is available, read it before applying it. Do not infer its rules from its name, and do not copy those rules into this skill.

| Need | Skill |
| --- | --- |
| The fix writes or edits code: names, spacing, in-file organization | `$code-style`, on the edited span |
| The fix decides a responsibility, module, boundary, or dependency direction | `$code-architect`, for that decision |

A local extraction with an obvious responsibility does not by itself require `$code-architect`. Judge the decision. Applying either skill does not widen scope: `$code-style` does not restyle a file, and `$code-architect` does not reorganize the project. Skip parts of their flow that do not apply. Do not invoke them again while their loaded instructions still cover the case.

After a correction, verify the behavior you touched and the residue that correction left. Do not restart the whole review.

If a specialist skill is absent, continue with project instructions and this review. Do not install skills, and do not block on the absence.

When instructions conflict, follow the higher-priority instruction and the project's requirements. A style or architecture preference does not authorize a contract change or a weaker guarantee.

## Judgment

Detailed criteria live in [references/checks.md](references/checks.md). Use four labels:

- **Confirmed defect** — requirements, a contract, or an invariant fail, with evidence.
- **Concrete risk** — a plausible break not yet validated. Report it as a risk.
- **Project convention** — how this repo already implements a choice. Follow it while editing. It does not replace a requirement, and it does not justify copying a neighbor's bug.
- **Preference** — another organization would also be correct. Do not report it and do not refactor for it.

Evidence is a reproduction, a test, an unambiguous trace of the flow, or a concrete sequence of concurrent operations. A race that the paths already demonstrate does not need a live reproduction. Say what you executed and what you inferred. A generic hypothesis is not a confirmed defect.

For a relevant finding, record: location, triggering scenario, contract or invariant, evidence, and the smallest sufficient fix.

## Workflow

```text
Integrity:
- [ ] 1. Scope the change
- [ ] 2. Name the changed behavior and the risks that apply
- [ ] 3. Walk the applicable checks (references/checks.md)
- [ ] 4. Fix or report
- [ ] 5. Verify
- [ ] 6. Report
```

Mid-feature, when the only trigger is a new dependency: skip this list and run New dependencies in [references/checks.md](references/checks.md).

## Flow at a glance

```mermaid
flowchart TD
  scope[1 Scope: task diff and direct dependencies]
  risks[2 Changed behavior and applicable risks]
  chk[3 Applicable checks only]
  mode{4 Fix or report}
  scope --> risks --> chk --> mode
  mode -->|analysis only, outside scope, or product decision| note[Report consequence and smallest fix]
  mode -->|confirmed defect or residue in scope| apply[Smallest fix in scope]
  apply --> verify[5 Verify affected behavior and residue]
  note --> verify
  verify --> out[6 Report evidence and limits]
```

### 1. Scope the change

Apply [Scope](#scope). List identifiers the diff renamed, replaced, or removed, and search the repo for the old names when residue or a live contract is in question.

### 2. Name the changed behavior and the risks that apply

State what the user asked for and which behavior changed. Name only the guarantees that behavior has. That list selects the checks. It is not a second specification, and it is not a prompt to cover validation, persistence, repetition, concurrency, or audit when they are absent.

### 3. Walk the applicable checks

Read [references/checks.md](references/checks.md). Apply every section whose subject is in the affected flow, including the rest of a touched contract: callers, tests, configuration, and docs that state the old facts. Skip the rest.

### 4. Fix or report

| Finding | Action |
| --- | --- |
| Confirmed defect introduced by the change, or a pre-existing defect the change made relevant, inside the authorized implementation | Apply the smallest fix. Read `$code-style` when editing code. Read `$code-architect` only when the fix is a responsibility, module, boundary, or dependency decision |
| Residue from this change: dead code, unused imports or parameters, debug leftovers, false existing docs, or a replaced path with no live contract | Remove or retarget it |
| Intentional public re-export, adapter, or facade with in-repo evidence | Keep it |
| Failing, skipped, or xfail test that still protects a live contract | Fix the implementation or keep the justified skip. Do not delete or weaken it to go green |
| Test or fixture that only protects removed behavior or an obsolete shim | Remove or retarget it after checking real discovery, not just text search |
| Pre-existing issue unrelated to the task | Report the consequence and the smallest fix. Do not edit |
| Fix would change a contract the task did not authorize, or needs a product decision | Report. Do not choose silently |
| Analysis-only request | Report. Do not edit |
| Concrete risk not yet validated | Report as a risk |
| Preference, or a checklist item that does not apply | Leave it out of the report |
| New dependency whose version was not resolved by the user or the repo pin | Follow New dependencies in [references/checks.md](references/checks.md). The lookup needs network; if it fails, stop and ask |
| User named a version, or the repo already pins the package and the user named no version | Follow that precedence. Do not bump or swap the package in this pass |

## Red flags

- "Tests pass", "the diff is small", or "the neighbor does this" used to keep a confirmed defect
- A finding created to complete a checklist the change does not exercise
- A refactor of a file because it was opened, or a project-wide move because a boundary was discussed
- A service, interface, repository, factory, or layer added with no identified responsibility
- A second name kept so existing tests need not move
- An assertion, mock, or expected result weakened so the suite goes green
- A lock, retry loop, cache, outbox, or idempotency key added with no concrete guarantee that needs it
- "No bugs", "no deadlocks", or "idempotency guaranteed" beyond the evidence
- A check reported that was not run
- Two flags, env vars, or config keys for one behavior left by this change
- Existing docs still stating a command, path, or invariant this change replaced
- A version on a **new** dependency that neither the user nor the repo named, and that was not checked against the registry or official docs in this session

## Examples

**Obsolete test vs regression.** A test still requires a flag the contract removed → retarget or remove it. A test fails because the new path drops a required rejection → fix the implementation. Keep the assertion.

**Orchestration vs mixed responsibilities.** A function that validates, stores, and notifies through steps that already have names is orchestration. Several calls are fine. A function that inlines the business rule, the persistence statement, the remote payload, and the user-facing text, so the rule cannot be understood or tested without the transport, is mixed. Extract the rule when that difficulty is concrete. Do not split it because of length.

**Rule duplication vs incidental similarity.** Two callers enforce the same cutoff and the same failure → one rule, so it changes once. Two loops that both take the first match, for unrelated data → leave both. Repeated test setup that keeps a case readable stays.

**Concurrent repeated requests.** The contract says one operation key produces the effect once. Two overlapping calls both see "absent" and both write. The check-then-write race is a defect when no constraint or atomic operation prevents the double effect. State that the conclusion is from the paths, not from a live race. One successful single-threaded run does not show the guarantee. Do not add a key to an operation that has no idempotency contract.

**Incompatible lock order.** Path A takes resource 1 then resource 2. Path B, which can run with A, takes resource 2 then resource 1. Report the cycle and the smallest consistent order. Do not add a process-wide lock as a precaution, and do not claim the program is deadlock-free.

**Audit that misses its claim.** The audit claims it detects removals. The job only re-reads rows that remain, so a removed row never appears. That is a confirmed gap. Fix the comparison or narrow the claim. Do not add a hash chain because an audit exists.

**Specialist skills.** A fix renames a local helper and edits that function → read `$code-style` if it is available, and limit it to the edited span. A fix needs a new module boundary → read `$code-architect` for that decision only. Extracting one duplicated rule into a local function does not start an architecture review. If either skill is missing, still make the smallest fix from project instructions and these checks.

**Simple change.** A message string changes. No state, no new dependency, and an existing test covers the text. Confirm the diff, run the project check for that area when one exists, and report. Skip transactions, locks, and abstraction review.

**New dependency.** The feature needs an HTTP client and neither the user nor the repo named one → pick a maintained client, confirm its current stable, and pin that. The repo already pins one and the user named no version → use the pin. The user named a version → use that version. Registry unreachable → stop and ask.

**Inside a delivery.** `$github-workflow` routes here before commit for Issue #42. Read #42's acceptance criteria. Two are covered by tests that ran; the third (error message shown to the user) has no check. Report it as not verified. A confirmed defect in scope is fixed before the commit; an open one is reported so the PR is not described as complete.

**Browser check only.** "Só confira se Editar também seleciona a linha." Open the route in the browser, click Edit, and observe two things separately: the editor opened, and the row is selected. Report each with what was seen. Do not edit or start a code review.

**Mobile with a desktop board.** "Confira a tela no mobile." Only a desktop board exists. Check use at the phone width (reachable controls, clipped text, overflow). Say that visual comparison was limited to the desktop width the board defines.

**Out of scope.** User asks to commit → `$git-commit`. User asks for a vulnerability review → not this skill. User asks to modernize the lockfile → a dependency upgrade, not this pass.

## Verify

Run the commands the project already names (`AGENTS.md`, package file, CI) for the area you touched. Use the project's test environment. Do not change production data or a live environment to reproduce a finding.

Details and limits are in [references/checks.md](references/checks.md) under Evidence and verification. Do not claim a command you did not run. A green suite is partial evidence. If a confirmed defect is still open, the work is not fully validated.

## Report

Keep it short:

- Each acceptance criterion the task stated: met (with evidence), not met, or not verified
- Confirmed problems fixed, with the scenario and what changed
- Problems or risks still open, and why
- Checks you ran
- Limits of that verification

Lead with the outcome. Do not add a generic lecture. Do not claim the absence of bugs, deadlocks, or idempotency beyond the evidence.

## Troubleshooting

- Huge diff: start with `git diff --stat`. Review behavior-changing hunks and leftover files. Skip categories the hunks do not touch.
- Generated files (`catalog/registry.json`, lockfiles): confirm they were regenerated on purpose. If a script owns the file, run the script.
- No `AGENTS.md`: use the project's other instructions and the contracts in the code you are changing.
