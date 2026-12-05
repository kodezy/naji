# AGENTS.md shape (root)

A shape, not a form. Agents load `AGENTS.md` on every task, so each line costs context on every task. Extra requirements make agents explore and check more without making them succeed more often. Keep what an agent cannot learn from the code, the manifests, or the linters, and route the rest to the doc that owns it.

Paths and commands come from the spec or the repo. A command only the spec names stays in the file; its part of the overview is **Planned**. Do not write "not configured" over a command the spec already fixed. Use the **detected** architecture overview path (`ARCHITECTURE.md`, `docs/ARCHITECTURE.md`, or `docs/architecture.md`) in every link. Other project docs: [project-docs.md](project-docs.md).

## Sections

Typical order. Omit a section with nothing true to say. Keep the headings an existing file already uses, and write them in the language of the project's docs.

| Section | Holds | Leave out |
| --- | --- | --- |
| Premise (one line under the H1) | What the file is and where truth lives: code and tests for current behavior, docs for promises, boundaries, and reasons | Project marketing, the README pitch |
| `How to work here` | How to approach a task here (read the area's code and tests first, open a doc only when the task touches its subject), then the code map in one or two lines: real top-level paths and what each owns | Directory trees, class inventories |
| `Commands` | The few commands agents run: bootstrap, validate, the fast and CI test commands. Add the traps the commands hide (needs Docker, slow suite, feature flags, required env). Link the full table in the development doc | The full setup guide, every script |
| `Easy to forget` | Rules an agent would break even after reading the area's code: boundaries, units, contract quirks, things never to commit. One bold lead per rule. Name the check that enforces it, when one exists | Style a formatter or linter already enforces, rules the code makes obvious |
| `Documents` | One bullet per existing doc: literal path and what it owns. One sentence that sends area-specific tasks to the matching area file. A **When to update** paragraph | Doc content, docs that do not exist |
| `Definition of done` | The checks that must pass, behavior against the task and the product doc, review steps the project uses, CI on the PR when the repo has CI | Generic advice ("write good code") |
| `Local instructions` | Host precedence (the user's message in the session wins), automation limits the user stated, scratch paths that stay out of git, how project skills arrive and which tasks use them | Host config contents, vendor research |

**When to update** says when a doc must change: when what it states changes (a promise, a boundary, a contract, the reason for a decision). Refactors and new tests do not. Add what the project wants from the agent at that moment: ask before contradicting the product doc, or offer doc changes instead of adding new topic docs on its own.

**Area routing** is one sentence that names each area file with the tasks that open it:

```text
Read the matching area doc when changing the wire messages (`protocol`), reconnect or the session loop (`runtime`), and build flags or profiles (`build`).
```

**Skills** in `Local instructions`: name a project skill only when the project installs it (lockfile or host skills folder) and a recognizable task needs it ("`integrity-review` before claiming done, `git-commit` when committing"). Do not list every installed skill.

**Host files** in `Local instructions`, only when present and a task must read them: `.github/copilot-instructions.md` and `.github/workflows/copilot-setup-steps.yml` for the Copilot coding agent, `GEMINI.md`, `.codex/config.toml`, and the hooks or MCP config files. Route to them; do not inline their contents.

**Landscape routing:** add [agents-routing.md](agents-routing.md) only when tasks here need current coding-agent facts or a harness review.

## Example

```markdown
# AGENTS.md

Repository map for coding agents. Code and tests are the source of current behavior; the docs keep promises, boundaries, and reasons.

## How to work here

Read the code and tests of the area before changing it. Open a doc only when the task touches its subject.

Code: `api/` (HTTP API), `core/` (domain logic and persistence), `web/` (dashboard). Tests mirror `core/` under `tests/`.

## Commands

- Bootstrap: `uv sync && (cd web && npm install)`
- Validate: `uv run ruff check . && uv run pytest tests/<area>` (the full suite needs Docker)
- Web: `cd web && npm test` · `npm run build` when routes or types change

Full table and CI: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Easy to forget

- **`core` never imports `api`** (enforced by `tests/test_layers.py`).
- **Money is integer cents**, never float.
- **Schema changes are new migrations**; an applied migration is never edited.

## Documents

- [docs/PRODUCT.md](docs/PRODUCT.md): what the product promises, the flows, the vocabulary.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): pieces, boundaries, dependency direction, invariants. Area detail in `docs/architecture/` (`billing`, `sync`).
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): setup, commands, tests, branches, PRs.

Read the matching area doc when changing invoices or payment states (`billing`) and import jobs or conflict handling (`sync`).

**When to update:** a doc changes when what it states changes: a promise, a boundary, a contract, or the reason for a decision. Refactors and new tests do not need a doc change. If a task contradicts the product doc, ask first.

## Definition of done

- Behavior matches the task and the product doc; no unrelated edits or dead code.
- Ruff and the tests of the touched areas pass; on a PR, CI is green.

## Local instructions

- Follow your host's instruction precedence; the user's message in the session always wins.
- Agents may commit, push a branch, and open or update its PR. Merging needs an explicit request.
- Local scratch stays out of git: `.temp/`, `.worktrees/`.
```

The example shows the shape. Its paths, commands, and rules are illustrations; write only what the target repo or spec supports.

## Older maps

Maps written from an earlier version of this skill use `Purpose`, `Repository map`, `Core invariants`, and `Context routing` with one "When …: read …" line per doc. They are valid. Patch them in place. Move one to this shape only when the user asks for a full map or a restyle.

## Anti-patterns

- "Before any task, read A, B, C, D…"
- Encyclopedic style guides (use the formatter or linter)
- Duplicating `README.md` onboarding or the development doc's setup
- Placeholder domains, commands, or vendor config files the repo does not have
- A routing bullet for a doc that does not exist, or one that every task matches
- Copying product, design, or setup content instead of routing to it
- A rule restated in prose when a test, linter, or CI check already enforces it, without naming that check
- A branch, merge, or CI convention the repo does not show ([development-process.md](development-process.md))
