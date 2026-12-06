# Integrity checks

Apply after the skill's scope and risk steps. Use a section only when its subject is in the affected flow. Skip the rest internally. Do not create a finding to fill a section.

Use the skill's labels and evidence rule. Local convention guides an edit. It does not replace a requirement, a contract, or an invariant, and it does not justify copying a neighbor's bug.

A relevant finding names location, triggering scenario, contract or invariant, evidence, and the smallest sufficient fix.

## Behavior and failures

- The change does what the task and the applicable contracts require.
- Invariants that the affected flow must keep still hold.
- Relevant failures are handled. A swallowed error, or an error turned into success, is a defect when the contract says the operation failed.
- Persisted state and the result told to the caller agree. Duplicate, missing, or mis-ordered external effects are defects when the contract cares about that outcome.
- An obvious defect in the flow stays in scope even though this pass is not a security, performance, or UI audit. Examples: a real credential in the change, or a required rejection that never reaches the user.

## Responsibilities

Use single responsibility as cohesion, dependencies, and reasons to change. There is no line, method, file, or class limit.

Investigate a function that mixes business rules, transport, persistence, integrations, and presentation when that mix makes the behavior hard to understand, test, or change.

An orchestrator may coordinate coherent steps. Several calls are not by themselves a violation.

Extract when there is an identifiable responsibility, a shared rule, or a concrete difficulty of comprehension, testing, or maintenance. A missing helper next door is not a reason to skip an extraction the change needs.

Do not add a service, interface, repository, factory, or layer to satisfy a principle. Do not add a trivial helper that only splits the reading. Speculative structure stays out. A function or boundary that the fix actually needs stays in.

When the fix is a responsibility, module, boundary, or dependency decision, read `$code-architect` if it is available and apply only the parts that fit. This review still decides that the problem is in scope and checks the result.

## Duplication and abstraction

Reduce duplicated knowledge: the same rule, invariant, or decision that must change together. Similar text that encodes different responsibilities stays separate.

Do not extract an abstraction only because two blocks look alike. Do not keep a duplicated rule only because the file has not extracted one yet.

In tests, repeated setup is fine when it keeps the case clear and isolated. A shared test helper needs a stable, understandable responsibility.

While editing, read `$code-style` if it is available and apply it to the span you change. That does not restyle the file and does not expand this review.

## Preserving guarantees

A responsibility or duplication refactor keeps:

- Transaction boundaries
- When locks are taken, in what order, and how long they are held
- Validation that depends on mutable state
- Rollback and failure handling
- Order and conditions of external effects
- Public contracts and error responses

When a guarantee must change to fix a defect, treat that as a behavior fix and validate that scenario.

## Residue and compatibility

Remove what this change stranded:

- Unused imports, locals, parameters, types, and exports
- Unreachable branches and finished migration TODOs
- Commented-out code and temporary debug output
- Config keys, flags, env vars, or files the new path never uses
- Scratch files and duplicate edits the user did not ask for
- A second implementation of the same behavior left beside the new one

Re-exports, adapters, and facades that the project intentionally publishes are not residue. Prove that with the project's own contract: documented user-facing API, lockfile schema, or an equivalent in-repo commitment.

Remove a replaced path when the evidence shows it is obsolete. Keep a public contract that is still in force. Do not keep a shim so tests can stay on the old name. Retarget those callers, then delete the extra name.

Distinguish a real layer from a migration leftover with project evidence. Names such as `compat`, `legacy`, `alias`, `deprecated`, `_old`, or `_v1` are a hint, not a verdict.

Do not add a deprecation wrapper as the cleanup. An internal rename in this session is not a public API.

## Tests

Include tests, fixtures, mocks, snapshots, and test utilities in the search.

### Dead tests

Remove or retarget a test asset when the evidence shows one of these:

- It protects behavior that was intentionally removed and has no live contract
- It exists only to hold up an obsolete shim
- It depends on a symbol or path that was replaced and has no remaining valid intent
- It is an auxiliary with no real use after the change

Before calling it dead, check runner collection, configuration, CI, convention-based discovery, parameterization, automatic fixtures, plugins, and dynamic references. No import and no textual reference does not prove it is unused.

Do not delete a test because it fails, because the fix belongs in production code, because it is skipped or expected-fail and the reason is unexamined, because the case is rare but valid, or because coverage did not move.

When an old test still protects a live contract, update it to the current path and keep its intent.

### Test quality

Do not weaken an assertion, a mock, or an expected result to make the suite green.

When the contract changed legitimately, update the tests to that contract and check that the protection still covers the risk.

A tautological test, a mock that replaces the rule under test, or a snapshot that hides the behavior is a problem when this task is involved and protection was actually lost. Fix that case.

Add tests in proportion to the behavior and the risk: core rules, rejections, failures, repetition, and concurrency when those are in the flow. Do not set a coverage target, require a test per helper, or require tests that mirror internal structure.

## State, atomicity, and idempotency

Use this section when the flow has mutable state, repeatable operations, or meaningful effects.

Identify what must remain true, which updates must happen together, what happens when a step fails, and how persisted state relates to the reported result.

When an idempotency contract exists, check:

- Identity and scope of the operation
- Sequential and concurrent repetition
- The same key with incompatible content
- Failure after persistence and before the response
- How deduplication relates to the effect
- Retention of the key, when that matters

A "does it already exist?" read followed by a write can race. The real guarantee is the constraint, atomic operation, transaction, or equivalent mechanism — not the read.

Do not add idempotency keys to every operation. Idempotency does not require byte-identical responses.

For persistence and external effects, look at failure before and after commit. Publishing after commit avoids announcing a change that rolled back. It does not guarantee delivery after a crash. Add an outbox, a queue, or distributed coordination only when a concrete guarantee requires it.

## Concurrency and retries

Use this section when simultaneous operations can change the result. Compare the concurrent paths, not one function in isolation.

Look for check-then-act and read-modify-write, lost updates, validation on state that can change, incompatible resource-acquisition order, locks held across slow I/O or external waits, and resources not released on error or cancellation.

Prefer a fix that reduces contention and keeps one acquisition order. Keep the critical section the invariant needs. Do not add a lock, a global mutex, or a stronger isolation level as a precaution.

For retries, judge the unit of work being repeated, whether the error is recoverable, whether effects can duplicate, the operational policy already in the project, and limits and waits that fit this context. Do not impose a universal attempt count or a retry mechanism. Do not blindly re-run a statement inside an aborted transaction.

Do not claim freedom from deadlock from a static reading or from one successful run.

## Repeated work and declared audits

Use the items that the flow actually has:

- Repeated queries or reads per element, including N+1
- Expensive work repeated across a listing
- Unbounded processing where the data can grow
- Connections, files, tasks, and locks left open on the exit paths

When the system claims an audit or reconciliation, compare the implementation with the claim. A pass over remaining rows does not detect removals if the claim says it does.

Do not prescribe a hash chain, a cache, or a two-way reconciliation for every project. Do not use a cache to hide an inconsistency. When a cache is part of the flow, judge invalidation and how stale a result may be.

## New dependencies and versions

Apply when the work adds a library, framework, SDK, CLI, runtime, generator, or other tool. While the feature is still being written, run this section only. The rest of the checklist waits for wrap-up.

The lookup needs network (package registry or official install docs). If it fails, stop and ask. Do not guess a version.

Precedence: a version the user named in this chat, then the repo pin (manifest, lockfile, or existing import), then the current stable. Naming only the package leaves the version to the repo pin. A newer release on the registry does not override the first two.

- User named a version in this chat → use that version, even when the repo pins another. Do not swap the package.
- User named only the package, or the repo already names it and the user named no version → use the repo version. New calls must exist in that version. Do not bump, and do not code against a newer major.
- Neither the user nor the repo names it → confirm the current stable of a maintained package in this session, then pin that. A version from memory, an old tutorial, or training data is not a source.
- Pre-release only when this repo already consumes pre-releases for that ecosystem, or the user asked for one.
- Deprecated or archived package, or a deprecated API, that neither the user nor the repo already uses → do not introduce it.
- Old scaffold or major-version setup that neither the user nor the repo already uses → use the current documented setup for that tool.

Out of scope: a repo-wide dependency upgrade, replacing a stack the project already runs, or chasing latest when the repo or the user already named a package or version.

## Stale project docs

Apply when the change altered facts that users or agents rely on: commands, flags, env vars, paths, lockfile fields, invariants, module names, or install steps.

Search existing files that already state those facts and patch them to the code now:

- `README.md`
- `AGENTS.md`
- The architecture overview (`ARCHITECTURE.md`, `docs/ARCHITECTURE.md`, or `docs/architecture.md`) and area docs that name the changed fact
- `DEVELOPMENT.md`, `OPERATIONS.md`, or another existing project doc that names the changed command or path
- `SKILL.md` and `references/` next to the change
- Comments or docstrings that describe the old contract

A passing suite does not make a wrong command acceptable. Patch the sentences this change made false. Do not create new docs, rewrite a harness map (`$agent-map`), or rewrite a README (`$write-readme`) unless that scope was requested. If `AGENTS.md` requires matching docs after a behavior change, that is still a patch, not a new map.

## Evidence and verification

Run the tools the project already configures, in proportion to the change. When a check fails, separate what this change introduced, what was already failing, and what you cannot determine. Use the evidence on hand. Do not require an unlimited history search.

For concurrency, prefer a test that coordinates the participants and observes the effects. Arbitrary sleeps and unbounded stress are not evidence. A mock that replaces the database does not demonstrate that store's transaction or lock behavior.

Do not modify a real environment or real data to reproduce a finding. Use the project's test environment.

Say what you ran and what you could not verify. Do not report a command you did not run. A green suite is partial evidence. An open confirmed defect means the work is not fully validated. Do not claim there are no bugs, no deadlocks, or that idempotency holds beyond that evidence.

If a script owns a generated file, run the script instead of editing the output by hand.
