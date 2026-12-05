# Project documents

Read this during Inventory. These are **recognized** document types, not a checklist. Find what exists, route to it, and update only what the task covers. Do not create a type because it is listed here.

## Recognized types

| Type | Owns | Does not own | Written by |
| --- | --- | --- | --- |
| `AGENTS.md` | Agent instructions, code map, commands, rules easy to forget, routing to the docs | Content of the docs it routes to | This skill |
| Architecture overview | System boundaries, components, dependency direction, data flow | Product intent, setup steps | This skill |
| `docs/architecture/<area>.md` | One factual area | A second overview | This skill |
| Product doc (`VISION.md`, `PRODUCT.md`) | Product problem, purpose, audience, intended behavior, decided scope, open hypotheses | Implementation, token values | `$product-discovery` |
| `DESIGN.md` or equivalent | Experience and visual principles, design-system conventions, component usage rules | Token values and geometry (design file or code token source) | `$penpot-design` |
| `DOMAIN.md` | Domain concepts, entities, relationships, domain invariants | Module layout | This skill, only when it exists |
| `DEVELOPMENT.md` or `CONTRIBUTING.md` | Local setup, environments, the full command set, testing, collaboration and delivery rules ([development-process.md](development-process.md)) | The few commands `AGENTS.md` lists | This skill, only when it exists |
| `OPERATIONS.md` | Deploy, runtime operations, observability, recovery | Local setup | This skill, only when it exists |
| Decision records | Significant architectural decisions, alternatives, trade-offs | Current-state description (the overview) | This skill, on request |

`README.md` belongs to `$write-readme`. Read it as a source; do not route agents to it for facts another doc owns.

## Locations

Each type may live at the root or under `docs/`, in the case the repo already uses (`docs/PRODUCT.md`, `docs/product.md`). Decision records live in `docs/adr/`, `docs/decisions/`, `adr/`, or the directory the repo already uses. Another name that clearly owns the same content (`VISION.md` or a brief for product, `docs/runbook.md` for operations, `CONTRIBUTING.md` for setup and delivery) counts as that type. When two such files both exist (`VISION.md` and `PRODUCT.md`), follow **Overlap**. Do not rename it.

The existing path is canonical. Do not move a file to match this table.

## Overlap

When two files appear to own the same content, open both before choosing:

- **Different jobs** (one is an overview, the other a product doc or an area file): keep both. Route each to its own task.
- **Same job, same facts:** in an overview or full-map task, merge into the fuller file and reduce the other to a one-line pointer. Remove it only when the user asks.
- **Same job, conflicting facts:** check the code, manifests, and CI. Keep what they support. Report a conflict they cannot settle, and ask.
- **Capture or commands-only task:** report the overlap. Do not merge.

## Capture into the owner

A fact goes to the existing doc that owns it. A domain rule goes to an existing `DOMAIN.md`, a setup step to an existing `DEVELOPMENT.md`, a deploy step to an existing `OPERATIONS.md`. With no owner, a factual area goes to `docs/architecture/<area>.md`. Product intent and design principles go to their skills. Do not write a second copy of a fact that already has a home.

## Routing

`AGENTS.md` routes in its `Documents` section, or in `Context routing` in older maps ([agents-md.md](agents-md.md#older-maps)). Patch the section the file already has.

One bullet per existing doc that a recognizable task must open: the literal path and what it owns. Area files share one sentence that names each with the tasks that open it. Examples:

```text
- [docs/PRODUCT.md](docs/PRODUCT.md): what the product promises, the flows, the visible rules, the vocabulary.
- [docs/DESIGN.md](docs/DESIGN.md): interface principles, color meaning, component usage.
- [docs/OPERATIONS.md](docs/OPERATIONS.md): env, deploy, migrations, monitoring.
- [docs/adr/](docs/adr/): decisions that changed a boundary, a dependency direction, storage, or a process split.
```

In a `Context routing` section, the same fact is one line: `When changing deploy, runtime, or recovery behavior: read OPERATIONS.md.`

No line for a doc that does not exist. No line that every task matches. Do not copy doc content into `AGENTS.md`. `AGENTS.md` keeps the commands agents run; the full setup stays in `DEVELOPMENT.md` or `README.md`.

## Opening line

Each doc this skill writes opens with one sentence under the H1: what the file covers, and where its neighbors live ("Local development is in DEVELOPMENT.md; HTTP contracts in architecture/api.md"). When a doc mirrors values that live in code, say that the code wins. Keep the opening line an existing doc already has.

## Decision records

Write one only when the user asks to record a decision, or when the request is a map from a spec that already lists decisions. A significant decision has real alternatives and trade-offs: a boundary, dependency direction, storage, protocol, or process split. File placement, naming, and a local refactor are not decisions to record.

Follow the existing numbering and template. With none, use the repo's decision directory or `docs/adr/`, a `NNNN-short-title.md` name, and:

```markdown
# NNNN. <Decision>

Status: Accepted | Superseded by NNNN
Date: <YYYY-MM-DD>

## Context

<forces and constraints>

## Decision

<what was chosen>

## Alternatives

<options considered and why they lost; omit if none were real>

## Consequences

<trade-offs accepted>
```

A changed decision gets a new record. Mark the old one `Superseded by NNNN` and leave its text. The overview describes the current system and links the decision directory; it does not repeat the records.

## Planned and implemented

A product doc or decision record can describe intent before code. Facts taken from it into the overview stay **Planned** until the repo supports them.
