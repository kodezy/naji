# Development process

Read when the scope covers how work is done in the project: setup, tests, task tracking, branches, commits, PRs, review, CI, merge, or what agents may do on their own. These are topics to recognize and route, not sections every project must have. Record only what the repo, its CI, its settings, or the user states. Never invent a convention to fill a topic.

## Topics

| Topic | Look in | Usually owned by |
| --- | --- | --- |
| Environment and commands | Manifests, `Makefile`, task runners, devcontainer, CI steps, README | `DEVELOPMENT.md` / `CONTRIBUTING.md` for the full set; `AGENTS.md` lists the few commands agents run |
| Test strategy | Test dirs, test config, CI jobs, existing docs | The development doc; `AGENTS.md` names the fast and full commands |
| Task management | Issue templates, labels, Projects use, an external tracker named in docs | The development doc. Routing only when agents must touch it |
| Branches, commits, PRs | `CONTRIBUTING.md`, PR and Issue templates, history of branch names and commit subjects | The development doc or `CONTRIBUTING.md` |
| Review and done criteria | `CODEOWNERS`, PR template checklists, `AGENTS.md` Definition of done | `AGENTS.md` Definition of done, short; detail in the development doc |
| CI and merge | `.github/workflows/` or the CI the repo uses, required checks, merge method, merge queue | The CI config is the truth; the development doc states the rules people follow |
| Limits of automation | User statements, `AGENTS.md`, `CONTRIBUTING.md`, host config | `AGENTS.md` Local instructions: what agents may do without asking (push, open PRs, merge, deploy) |

Repository settings (protection, required reviews, allowed merge methods) live on the host, not in the tree. Read them only when a GitHub tool is available and the scope needs them; otherwise say they were not checked.

## Where it goes

- Existing `DEVELOPMENT.md`, `CONTRIBUTING.md`, or an equivalent owns the process. Patch it; do not start a second one.
- With none, and the user asked to document the process: short facts in `AGENTS.md` (commands, Definition of done, automation limits) and the rest in `DEVELOPMENT.md` only if the content does not fit there.
- One routing bullet, for example: `CONTRIBUTING.md: setup, tests, branches, PRs, and merge.` A rule agents must follow on every delivery ("Merging needs an explicit request") goes in `AGENTS.md` Local instructions with a link to the section that holds the detail.
- Do not copy CI config, templates, or the full setup into `AGENTS.md`.

Decisions are not made here. The process the team wants is the user's call; how GitHub operations run is `$github-workflow`; structure is `$code-architect`; product scope is `$product-discovery`; design-system rules live in the design file (`$penpot-design`).

## Proportional flow

Reference for routing a project's work, and for the short guidance an `AGENTS.md` may carry when the user asks for it.

New product: product understanding → initial architecture → design → development process → planning → implementation → review → validation → delivery. Stages iterate. Architecture and design can evolve together. The agent map can exist from the start and grow with each stage.

Existing work:

- Localized fix: read the context, implement, validate.
- Defined feature: reuse the requirements, plan what is missing, execute.
- Structural change: review the affected decisions and contracts before implementing.

No stage requires a document, an Issue, or a formal plan by itself. The repo's real requirements for branches, PRs, tests, and CI still apply. Planning can come from the user, a planning skill such as Superpowers, or another capability. Agents do not need to announce which case a task is.
