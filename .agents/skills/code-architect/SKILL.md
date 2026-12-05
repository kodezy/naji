---
id: 18
name: code-architect
description: Shapes the smallest structure — module responsibilities, boundaries, dependency direction, data ownership, and contracts — for an initial architecture, a feature, a structural review, or a module refactor. Use for architecture, modules, dependencies, data model, contracts, onde colocar. Not for in-file spacing (code-style), AGENTS or architecture maps (agent-map), product briefs (product-discovery), or repo-wide rewrites for a small change.
---

# Code architect

Organize the project with clear responsibilities, understandable dependencies, and the smallest structure the current need asks for.

These guidelines are enough on their own. Official language and framework documentation applies when the physical layout depends on the version or the tool.

## When to use

- Implement a feature that decides a module, boundary, dependency, data owner, or contract
- Propose the initial architecture of a new product from its brief or spec
- Review module layout or refactor modules
- "arquitetura", "módulos", "fronteiras", "dependências", "onde colocar"

Not for spacing, internal symbol names, and formatting (`$code-style`). Not for writing `AGENTS.md` or an architecture overview (`$agent-map`). Not for product direction or a product brief (`$product-discovery`). Without `$code-style`, preserve the file's style and the formatter; do not reformat beyond the structural edit.

Apply the smallest structure without asking for confirmation when the request includes the change and the order below already allows it.

## Principles

- Adapt to the language, framework, and size. A script stays one file. A small application gets a few modules. Separate capabilities, boundaries, or processes when the need is concrete.
- Preserve behavior in a structural refactor unless the task asks for a behavior change.
- Do not reorganize the repository to fit a small feature.
- Avoid an empty folder, a layer for a hypothetical future, speculative abstraction, and a pattern adopted without an identified problem.
- Clean Architecture, DDD, MVC, microservices, or the equivalent enter only if they solve a problem already seen. Separating modules does not create a service or an independent deploy.
- Do not impose a server architecture on a frontend, library, CLI, or embedded project.
- Do not copy another system's registry, pipeline, or topology onto a problem that does not use them.
- Do not make the domain generic for a hypothetical use.

Decision order:

1. Semantic correctness, safety, and contracts the task requires.
2. Explicit user instruction and project requirements.
3. Documented local configuration and convention, and organization in the code that is already adequate.
4. Idiomatic practice of the language and framework.
5. Preferences in this skill.

Local convention does not justify a defect. If a conflicting instruction would keep the defect, explain the problem and propose an alternative. If the current organization solves the task, keep it.

When reviewing, classify each note:

- **Correction:** a boundary that breaks a contract, a real cycle, a responsibility that does not belong there. Fix it only if the request includes the change, and only the minimum change.
- **Project convention:** layout and names the repository already follows. Follow them.
- **Preference:** a shorter name or a flatter module, when the items above leave a choice. Mark it as a preference. Do not treat it as a defect.

## Inputs

Start from the requirements and the current state. Requirements: the request, the Issue, the plan or spec, and the product doc (`VISION.md`, `PRODUCT.md`, a brief, or what `AGENTS.md` routes to). Current state: the code, manifests, the architecture overview, and decision records. Do not reopen a product decision; when a requirement is missing and the structure depends on it, ask or state the assumption.

## Flow

1. Read local instructions and the relevant files. Identify the language, version, framework, and tools. For a significant structural change, also read the decisions recorded for that area (see **Recorded decisions**).
2. Identify the existing organization and the concrete need. Do not assume it is correct only because it exists.
3. If the request is review only, classify each note (correction, project convention, preference) and stop unless the user asked for the change.
4. Choose the smallest change that solves the problem.
5. Define what each module owns, where it lives, and which dependency it may use.
6. Implement within the requested scope.
7. Check behavior, imports, contracts, and the relevant tools.

If the change creates a folder, moves a module, or crosses a boundary, read [references/structures.md](references/structures.md) before proposing the tree. Those trees illustrate scale. Do not copy them.

## Recorded decisions

A significant structural change adds or moves a boundary, changes dependency direction, storage, or a protocol, or splits a process. Before one, read the architecture overview and the decision records for that area: the directory `AGENTS.md` routes to, `docs/adr/`, or `docs/decisions/`. Skip this for file placement, names, and a local refactor.

- An accepted decision is a documented project convention (decision order 3). Follow it.
- If the task needs to depart from it, name the record and the conflict before changing code. Do not contradict it silently. A superseded record is history, not a constraint.
- When this task makes a significant decision with real alternatives, say so in the report and offer to record it. Write the record only when the user asks; `$agent-map` owns its shape. A changed decision gets a new record that supersedes the old one; the old text stays.
- Do not record placement, naming, or minor refactor choices.

## Data and contracts

Decide, for the scope of the task:

- Which module owns each piece of data and is the only one that writes it.
- Where each contract is defined: API, schema, event, CLI, file format, public function. One definition; consumers read it.
- Which consumers a contract change reaches, before changing it. A breaking change to a public or cross-process contract needs explicit authorization, a version, or a migration path.
- Where validation happens at a boundary, and what crosses it.

A local change that keeps every contract skips this section.

## Proposed and implemented

Label a structure that does not exist yet as **Proposed** (the overview calls it **Planned**). Describe the existing code as **Implemented** only after reading it. When proposing an initial architecture, keep it to the modules, data owners, contracts, and dependency direction the first complete flow needs; leave later capabilities as open points. Deliver it in the report or the spec the user names. `$agent-map` writes or updates the architecture overview when the user asks to persist it. A localized change does not need a new architecture document.

## Structure

Scale:

- One script or one operation: one well-organized file.
- A small application, with distinct reasons to change: a few cohesive modules.
- A larger application: separate capabilities, boundaries, or processes when independence, a dependency, or change already shows up.

Adapt the physical form to the ecosystem. Several files can be one package or namespace. Do not replicate another language's tree.

Flat means avoiding unnecessary depth and repetition. It does not mean putting everything in one folder, or creating a subfolder only to shorten a compound name.

Two entry points only when they already exist, or when the project needs different processes or surfaces. A single server does not gain another executable to imitate someone else's split.

## Names

For files and modules, prefer a simple, direct, one-word name when the path already gives the context. That is not a rule for a function, variable, or type.

- `network/nodes`, not `network/worker_network_nodes`
- `planning/reference`, not `planning/market_reference`
- `market/activity`, not `market/market_activity`

`routes`, `client`, `models`, `rules`, `pricing`, `storage`, `config`, and `runtime` work when they name the real responsibility.

Two words beat a new hierarchy or an ambiguous term: `late_fee` (or the language's equivalent) instead of a `fees/` folder created only to abbreviate.

Adapt the extension, capitalization, and separator (`nodes.py`, `nodes.ts`, `nodes.rs`). Follow the language of the project's symbols. In a new project, use the language in which the user described the domain, except for a name the framework requires.

Preserve a name the framework requires and an existing public contract. Do not rename a stable neighbor to shorten a name.

## Responsibilities

Typical direction, using the names the project already has:

```text
entry → capabilities → persistence and integrations
```

- The entry receives input, composes dependencies, and coordinates calls.
- The rule stays out of transport and presentation when that makes evolution and tests easier.
- Persistence and integration have an explicit place. A shared module that also persists or integrates is not domain isolated from infrastructure.
- What is shared does not import the entry point.
- Avoid a cycle.
- `core`, `shared`, `common`, and `utils` do not accumulate unrelated code. Those names are not required.
- Specific code stays in the feature. Promote it to shared when the common responsibility is already demonstrable.
- Capabilities do not import each other without a real dependency. If they change together and only make sense together, keep one module.
- Create an interface, trait, or protocol at a useful boundary. Do not create an interface for every type.
- Prefer composition when it simplifies the dependency.

## Decomposition

Split when there is an independent responsibility, a distinct dependency, different reasons to change, or a concrete difficulty understanding, testing, or maintaining the code.

Keep together what has high cohesion, even if the file is large. There is no universal limit of lines, methods, or directory levels.

Avoid the file that concentrates everything and the fragmentation that needs many files to understand one simple operation.

Do not extract an abstraction only because two passages look alike. Confirm the same responsibility and whether they should evolve together.

## Review

Report a concrete problem, its effect, and the minimum change. Distinguish a defect from a preference. Adequate organization stays.

Do not edit a file outside the scope. Do not reformat the project during a structural review. Do not move neighboring code only to align a name or a folder.

## Verification

Proportional to the change:

- Check imports, contracts, and the behavior that was touched.
- Run types, compilation, and tests the project already configures for that area.
- A change that preserves behavior: say so and run the relevant check. Do not create a test that only mirrors the internal structure.
- Do not introduce a tool or change configuration for aesthetics.
- Say what ran and what could not be verified. Do not claim a command that did not run.

## Example

Request: "Adiciona cancelamento na API."

Read the routes and the orders module. Put the handler where the routes already live and the rule where the order rule already lives. Do not create a layer or rename neighboring modules. Check imports and tests for that area.

Request: "Um script para renomear arquivos."

Deliver one file. Do not create packages.

Request: "Troca o SQLite por Postgres no serviço de pedidos."

Read `docs/adr/`. Record 0003 chose SQLite for single-host deploys. Name that record and ask whether the deploy constraint changed before moving the storage. After the change, offer a record that supersedes 0003.

Request: "Com base no PRODUCT.md, qual a arquitetura inicial?"

Read the product doc and the empty repo. Propose a few modules for the main flow, the data each owns, the one external contract, and the dependency direction, labeled Proposed. Name the open points the brief leaves. Do not scaffold folders. Offer `$agent-map` to persist it as a Planned overview.

Request: "Revisa a arquitetura deste serviço."

If the current boundary works, say so. If it does not, point out the effect and the smallest correction. Do not reformat the rest.
