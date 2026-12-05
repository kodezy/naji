# Architecture overview shape

Map the **actual** system at the repo's canonical overview path: `ARCHITECTURE.md` (root), `docs/ARCHITECTURE.md`, or `docs/architecture.md`. Typically **under ~150 lines**. Longer detail, and a single captured topic, go to `docs/architecture/<area>.md`, linked from the overview's **Detail index** when that section exists.

If more than one overview exists, follow **Overlap** in [project-docs.md](project-docs.md); do not maintain parallel essays. Product intent, design principles, and setup stay in their own docs.

The overview keeps what the code cannot say on its own: what it commits to, where the boundaries are, and why the choices that matter were made. Once code exists, the code is the source for internal design.

## Overview sections

Candidates, not a checklist. A small app may need only a premise, the pieces, the boundaries, and the verification. Keep the headings an existing file already uses.

| Section | Holds |
| --- | --- |
| Premise (one line under the H1) | How the system delivers the product doc (link it when it exists), and that this file adds no requirements |
| `Goals` | The few architectural goals, in priority order, that decide trade-offs here |
| `Pieces` | Processes, packages, or crates: real code path and role, in a table. A small diagram (Mermaid or text) when the connections matter. A short **Why …:** paragraph for each choice a reader would question |
| `Boundaries` | What each piece owns and does not own; public contracts |
| `Dependency direction` | Allowed direction, then what is forbidden. Name the check that enforces a rule when one exists |
| `Invariants` | Numbered system-wide rules, each linking the area file that holds its detail |
| `Commitments and internal design` | What is a commitment (boundaries, invariants, public contracts) and what is free to change while those hold (file names, helpers, how work is split, the level at which a case is tested) |
| `Verification` | Architecture checks, or that none exist yet; what CI runs. Link the development doc for commands |
| `Decisions` | The decision directory, when records exist. Link it; do not restate the records |
| `Detail index` | One bullet per existing area file: link and what it covers |
| `Freshness` | `Last verified: <YYYY-MM-DD>`, only when the project keeps it |

Label each section **Planned** or **Implemented** when the file mixes a spec with code (see below).

### Example (excerpt)

```markdown
# Architecture

How the service delivers [PRODUCT.md](PRODUCT.md): pieces, boundaries, dependency direction, and the reasons behind the choices that matter. This document does not add or remove requirements.

## Goals

1. **Never act on missing data.** A missing input makes a result unavailable; it is never filled with a default.
2. **Shared logic, thin edges.** Rules and persistence live once in `core`; `api` and `worker` only wire them.

## Pieces

| Piece | Code | Role |
| --- | --- | --- |
| **api** | `src/api/` | Public HTTP API |
| **worker** | `src/worker/` | Background jobs |
| **core** | `src/core/` | Domain logic and persistence. Not a process |

**Why two processes:** long jobs must not stall the API, and a worker restart must not take the API down.

## Dependency direction

`api → core` · `worker → core`

Forbidden:

- `core` importing `api` or `worker` (`tests/test_layers.py`).
- `api` and `worker` importing each other; they talk through the queue.
```

The example shows the shape; its names are illustrations.

## Area files (`docs/architecture/<area>.md`)

One topic per file. The H1 is the area name. One sentence under it says what the file covers and links its neighbors.

- H2 titles come from the area itself (`Statuses`, `Handshake`, `Reconnect`), short and plain. `Scope`, `Invariants`, and `Limits` are common. Use H3 only when a split helps. Omit a heading with nothing to say.
- Keep contracts, guarantees, and reasons. Tables fit statuses, fields, and error codes.
- Record what the code cannot explain: a limit, an ordering, a choice between real options. Put it in a `Decisions` section, or inline after the fact it explains as *(decision: …)*. A significant decision with real alternatives also fits a decision record ([project-docs.md](project-docs.md#decision-records)).
- No file inventories, tutorial padding, Getting Started, Features, table of contents, `TODO`, or `TBD`.

```markdown
# Sessions

How runs start, share a worker, and end. The workflow inside a run is in [pipeline.md](pipeline.md).

## Statuses

| `status` | Meaning |
| --- | --- |
| `queued` | Waiting for the worker lease |
| `running` | Lease held |

## Invariants

- **FIFO lease per worker.** Only the lease queue orders who runs next.
```

## Planned sections

A written spec may define stack, boundaries, and commands before code exists. Label those sections **Planned**. Label sections the repo already supports **Implemented**. Drop **Planned** when code or checks support the description. Do not replace a decision the spec already made with "not configured".

## Anti-patterns

- Class inventories copied from the codebase
- Theoretical layers with no folder mapping
- A number or name that only the code needs, restated as a second contract
- Duplicating the same essay in the overview and under `docs/architecture/`
- Forced migration between the root and `docs/` overview paths when one good file already exists
- A second docs tree (`docs/<topic>.md`) beside `docs/architecture/`
- Tutorial padding in area files
