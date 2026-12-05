---
id: 1
name: agent-map
description: Writes a project's agent harness docs — AGENTS.md, an architecture overview, area docs, and decision records — from the repo and from a written spec, and routes agents to the project docs that already exist, including the development process (setup, tests, branches, PRs, CI, automation limits). Use for harness map, set up the agent harness, update AGENTS.md, architecture for agents, spec pronta, document an area, record an ADR, document how agents work here, monta a harness, anote/grave/registre no projeto. Not for README (write-readme), GitHub operations (github-workflow), catalog skills (skill-creator), module layout (code-architect), product briefs (product-discovery), personal notes, or vendor research dumps (research-coding-agents).
---

# Agent map

Write short, factual maps in the target project. Read the spec and the repo first. Do not invent domains or commands.

Talk to the user in their language. Write the files in the language the project's docs already use. For a project without docs, use the language the user asks for, else English.

## Principles

- **Context costs on every task.** Agents load `AGENTS.md` on every task, and they follow what it asks. Extra requirements make them explore and check more without making them succeed more often. Keep what an agent cannot learn from the code, the manifests, or the linters.
- **Code is the source of current behavior.** Docs keep promises, boundaries, contracts, and reasons. A file inventory or a number only the code needs goes stale and becomes a second, wrong contract.
- **One owner per fact.** Each fact lives in one doc; `AGENTS.md` routes to it.
- **Checks over prose.** A rule a test, linter, CI job, or hook can enforce belongs there. The map names the check that enforces it; suggest a check when a rule only prose holds.
- **Earned sections.** The shapes in `references/` are what mature maps converge on, not forms to fill. Write a section or a doc only when the project has something true to put in it.

**Scope** — match the user ask; do not run every step by default:

| Request | Do |
| --- | --- |
| Update commands / routing in `AGENTS.md` | Patch `AGENTS.md` and minimal links only |
| Architecture map | Update the architecture overview + detail index only |
| Document area X / capture a repo fact | The existing doc that owns the fact, else `docs/architecture/<x>.md` + its routing in `AGENTS.md` (and a Detail index bullet if that section exists). Do not rewrite the map |
| Record a decision | One decision record ([references/project-docs.md](references/project-docs.md)). Link the decision directory only if the overview does not already |
| Full harness / agent docs | Architecture overview (if needed) + area docs for areas with contracts or invariants worth keeping + `AGENTS.md` |
| Spec ready to develop | Overview + `AGENTS.md` from that spec; routing only for docs a task must open |
| Development process (setup, tests, tasks, branches, PRs, CI, merge, automation limits) | Read [references/development-process.md](references/development-process.md); patch the doc that owns the process and the `AGENTS.md` lines that route to it |

This skill's `references/` is **catalog knowledge** — do not copy it into the user's repo.

Persist only when the user asked to map, document, capture, or refresh. Never write these files as a side effect of ordinary implementation.

## When to use

- "Create / update AGENTS.md", "monta a harness deste projeto"
- "architecture for agents", `ARCHITECTURE.md`, `docs/ARCHITECTURE.md`, `docs/architecture.md`
- "route agents to our docs", "registra essa decisão", "write an ADR"
- "harness map", "mapa do repo para IA"
- "spec pronta", "a partir da spec", "cria o AGENTS e a arquitetura"
- "documenta X para o agente", "anote/grave/registre no projeto"

Not for:

- README → `$write-readme`
- Catalog skills → `$skill-creator`
- Code layout migration or domain rewrites → `$code-architect`
- A product brief, `PRODUCT.md` content, or deciding what to build → `$product-discovery`. Use a finished brief as a spec only when the user asks for maps
- Design principles or `DESIGN.md` content → the design work that owns the decision (`$penpot-design` for a Penpot file). This skill only routes to an existing `DESIGN.md`
- Personal notes (nota pessoal, não vai pro git) — do not write them into the project
- Commits → `$git-commit`
- Running GitHub work (Issues, PRs, CI, merge) → `$github-workflow`
- Installing project skills → `brantz install` (`$brantz-operator`)
- Live vendor research or harness review → `$research-coding-agents` (do not paste dumps into `AGENTS.md`)

## Sources

The spec and the repo feed the same maps.

- **Spec** (the file the user names, or `docs/specs/` when that is the spec): planned stack, boundaries, vocabulary, and commands the spec already names.
- **Repo:** implemented layout and commands from code, manifests, README, and CI.

Label each section **Planned** or **Implemented**. Drop **Planned** when code or checks support that section. Do not write "not configured" over a stack, folder, or command the spec already fixed. Do not invent stack, folders, CI, or commands that neither the spec nor the repo names — ask or omit.

No spec and no meaningful tree: ask which spec to use. Do not draft a map from a one-line idea. A vague product idea is `$product-discovery`.

**Routing:** `AGENTS.md` routes in its `Documents` section, or in `Context routing` in older maps. One entry only when a task must read that file. No filler lines.

**Version control:** Write map files when the user asked to save them. `docs/plans/` and `docs/specs/` stay on disk; whether they enter a commit is decided by `$git-commit` from the request, the index, and the project's practice. Write in `AGENTS.md` that the repo versions such a tree only when the user says so. Durable product and architecture decisions belong in the product doc, the overview, or decision records, not in `plans/` or `specs/`. Do not create harness or scratch trees while mapping (`.cursor/`, `.claude/`, `.codex/`, `.hermes/`, `.agents/`, `.tmp/`, `.temp/`). Note host config (rules, hooks, MCP) only when it changes routing; do not paste those trees into `AGENTS.md`. Commits → `$git-commit` only when the user asks.

## Workflow

### 1. Inventory

**Capture only:** read the topic's code, the existing doc that owns the topic if any ([references/project-docs.md](references/project-docs.md)), the routing section of `AGENTS.md`, and the overview Detail index when that section exists. Do not rewrite the map.

**Map or overview:** read what exists (do not delete):

- Root: `AGENTS.md`, `README.md`
- Architecture overview: `ARCHITECTURE.md`, `docs/ARCHITECTURE.md`, or `docs/architecture.md` (see detection below)
- `docs/architecture/` detail files if present
- Agent config (presence only): `.cursor/rules`, hooks, MCP, `CLAUDE.md`, Copilot/Gemini/Codex config, installed project skills and their lockfile
- Tooling and CI: manifests, `Makefile`, `.github/workflows/` (or the CI the repo uses), PR and Issue templates, `CODEOWNERS`
- Checks that already enforce rules: architecture or layer tests, lint rules, CI steps
- The spec the user named, and `docs/specs/` when present
- Other project docs, at the root or under `docs/`: product (`VISION.md`, `PRODUCT.md`), design, domain, development (`DEVELOPMENT.md`, `CONTRIBUTING.md`), operations, and decision records. Note presence; open one only when the scope needs it. Types, locations, and overlap rules: [references/project-docs.md](references/project-docs.md)
- `docs/plans/` if present

**Architecture overview detection:**

Candidates: `ARCHITECTURE.md`, `docs/ARCHITECTURE.md`, `docs/architecture.md`. Use the filename a directory listing shows; on a case-insensitive filesystem the two `docs/` names can be one file.

1. Only one exists → that path is canonical; preserve location and case.
2. More than one exists → open each and follow **Overlap** in [references/project-docs.md](references/project-docs.md). Do not pick one by path alone.
3. None → default new file: `ARCHITECTURE.md` at repo root, unless the user or the repo already keeps project docs under `docs/`.

If `AGENTS.md` is already a concise map: patch it. Do not rewrite it for style.

### 2. Discover (read-only)

Infer layout, dependency direction, and vocabulary. A command or boundary counts as **Implemented** only when the repo, CI, manifest, or README already has it. The same fact counts as **Planned** when only the spec names it. Omit it when neither source names it. Do not reorganize code.

Note what an agent would get wrong after reading the code: a boundary the imports do not show, a unit, a contract the deployed side depends on, a slow or Docker-bound suite, a feature flag the default build lacks. Those are the facts worth mapping.

### 3. Architecture overview (when in scope)

Use [references/architecture-md.md](references/architecture-md.md) at the **detected canonical path**.

- Target typically **under ~150 lines** in the overview file.
- Split long factual sections into `docs/architecture/<area>.md` with a **Detail index** in the overview.
- Keep the reasons for choices a reader would question, and what is commitment versus internal design.
- **Implemented vs planned:** one document may mix both; use section labels. Remove a **Planned** label per section when code or checks support that section.
- Do **not** move the overview between the root and `docs/` unless merging duplicate content.

### 4. Area doc (when in scope)

One topic per `docs/architecture/<area>.md`. Follow the area-file shape in [references/architecture-md.md](references/architecture-md.md).

- Facts from the repo, or from the spec when the behavior is still **Planned**. Contracts, guarantees, and the decisions the code does not explain. No tutorial, Getting Started, Features, TOC, `TODO`, or `TBD`.
- H2 titles come from the area (`Statuses`, `Handshake`); `Scope`, `Invariants`, and `Limits` are common. Use H3 only when a split helps. Omit a heading with nothing to say.
- If a fact is required and missing, ask. If it is optional, omit it.
- If `AGENTS.md` exists, add the area to its routing: the area routing sentence in `Documents`, or one line in `Context routing`. If the file has no routing section, add the heading and that entry only.
- Add a Detail index bullet only when the overview already has that section.
- Do not invent a separate docs index. Do not restyle `AGENTS.md` or the overview.

### 5. `AGENTS.md` (when in scope)

Use [references/agents-md.md](references/agents-md.md). Link the **literal** architecture overview path.

- **How to work here:** how to approach a task, then the code map in one or two lines.
- **Commands:** the few agents run, with the traps they hide; the full table stays in the development doc.
- **Easy to forget:** only rules an agent would break after reading the code; name the enforcing check when one exists.
- **Documents:** one bullet per existing doc a task must open ([references/project-docs.md](references/project-docs.md)), the area routing sentence, and **When to update**.
- **Definition of done:** the checks and reviews the project actually uses.
- **Local instructions:** follow the **host product's** documented precedence; user chat wins; automation limits the user stated; scratch paths kept out of git; installed project skills by task; host files a task must read. Landscape line from [references/agents-routing.md](references/agents-routing.md) — task-based, not because a skill is installed. Mention nested `AGENTS.md` only if the repo uses them.
- `CLAUDE.md`: keep an existing one pointing at `AGENTS.md` with the `@AGENTS.md` import (Claude Code docs). Create it, with that single line, only when the user works with Claude Code and asked for the full harness.

Target: typically **under ~120 lines** at root; mature maps run 40–80.

### 6. Optional suggestions (no scope creep)

Project skills via `brantz install`, a test, lint rule, or hook for a rule that only prose holds, cloud agent setup — suggest only.

### 7. Deliver

Summarize scope (what you touched), canonical architecture path, commands documented, and deferred work.

## Examples

**Commands only.** "Atualiza só os comandos no AGENTS.md." Patch Commands and affected routing; do not rewrite architecture.

**Full map.** "Mapa completo deste repo Python." Detect overview path → factual architecture map with goals, pieces, boundaries, and the reasons that matter → area docs only for areas with real contracts → `AGENTS.md` with real `pytest`/CI commands and the rules easy to forget.

**Full harness, new shape.** "Monta a harness deste projeto como nos outros." Read the repo and its existing docs. Write or patch the overview and the areas that carry contracts, then `AGENTS.md` with How to work here, Commands, Easy to forget, Documents, Definition of done, and Local instructions. Skip a doc type the project has no content for (no `DESIGN.md` for a project without UI). Keep `CLAUDE.md` as `@AGENTS.md` when the user works with Claude Code. Suggest a test for a boundary that only the map states.

**From a spec.** Spec names the stack, boundaries, and `pnpm test`, and there is little or no code. Read that spec and the repo. Write the overview with **Planned** sections from the spec. `AGENTS.md` links the spec and the overview. Record `pnpm test` because the spec names it. Route only to docs a task must open. Do not create `.cursor/` or commit `.tmp/`.

**Capture.** "Documenta o fluxo de install." Write `docs/architecture/install.md` from the installer code. Add it to the area routing in `AGENTS.md`. Do not rewrite the overview or README.

**Process.** "Documenta como os agentes trabalham aqui." Repo has `CONTRIBUTING.md` with branch and PR rules, and CI in `.github/workflows/`. Keep the rules there. In `AGENTS.md`, add the test commands, a Definition of done that names the required checks, one routing bullet to `CONTRIBUTING.md` for branching and PRs, and the automation limits the user stated (for example: push and open PRs, never merge). Do not invent a branch convention the repo does not show.

**Existing docs.** Repo has `docs/PRODUCT.md`, `docs/DEVELOPMENT.md`, and `docs/adr/`, and no routing for them. "Atualiza o AGENTS.md." Add one routing entry each for product changes, structural changes (ADRs), and setup, in the routing section the file uses. Keep the commands agents run in `AGENTS.md`; do not copy the setup guide. Do not create `DESIGN.md` or `DOMAIN.md`.

**Older map.** `AGENTS.md` has `Core invariants` and a `Context routing` list, and the user asks to add the new `billing` area. Add one `Context routing` line. Do not convert the file to the current shape unless the user asks for a full map or a restyle.

**Duplicate overviews.** `ARCHITECTURE.md` and `docs/architecture.md` both describe the system and disagree on the database. Check the code, keep the supported fact in the fuller file, reduce the other to a pointer, and report what changed.

## Quality bar

Map, not manual. Planned facts come from the spec; implemented facts come from the repo. Every line in `AGENTS.md` earns its cost on every task. Docs in the project's language. One area file, one job.
