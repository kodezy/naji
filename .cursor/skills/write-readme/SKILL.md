---
id: 17
name: write-readme
description: Writes, reviews, and updates a professional, concise README from the real project. Use for create README, review README, update README, or simplify README. Not for AGENTS.md, architecture, or area docs (agent-map), personal voice (dna-writter), PR text (github-pr), or catalog skills (skill-creator).
---

# Write README

Write the project's entry point, not its complete technical documentation. A reader should quickly see what the project does, find requirements, complete first use, and look up commands or extra docs without rereading the whole file. When a useful interface or demo exists, they should be able to see it.

**Concise** means no redundancy and no filler. It does not mean fewer lines, collapsed groupings, or several facts packed into one sentence. Balance accuracy, brevity, and ease of reading. Match outline and depth to the project. Do not impose a universal template.

Talk to the user in their language. A new README is English. Keep the language of an existing README. Change language only when the user explicitly asks.

Edit the README the user named. If they did not name one, edit the existing project README; if there is none, create `README.md` at the project root. If more than one README fits and the request does not say which, ask.

Do not change code, dependencies, configuration, or license to make the project match the text. Do not add translations, extra docs, or diagrams beyond the one `Architecture` allows unless asked. Including an existing logo or preview is in scope. Follow local instructions and stay inside the requested scope.

## When to use

- Create, rewrite, simplify, review, or update a project README
- "escreve o README", "revisa o README", "atualiza o README", "simplifica o README", "write the README"

Not for: documentation that is not a README; `AGENTS.md`, architecture, or area docs → `$agent-map`; posts or messages in the author's voice → `$dna-writter`; PR titles or bodies → `$github-pr`; catalog skills → `$skill-creator`.

## Investigate first

Read the available context before writing:

- Existing README and docs that describe behavior
- Entry points and the code behind them
- Dependency manifests and version files
- Scripts, configured commands, and tools
- Configuration examples
- Tests and CI workflows
- License and authorship, when they matter for the README
- Existing logo, preview media, and verifiable badge sources
- Primary stack in the manifests and service images

Name the language, framework, package manager, and the real run path. Follow those conventions. Do not add alternative tools.

Describe implemented behavior only. Do not present plans as features. Do not invent capabilities, results, or licenses.

If the project is not available, ask for the files or facts required for a reliable README. Do not draft from guesses.

## Shape

Use a **shallow structure with clear information groups**. Adapt the grouping to the project. These are decision references, not required modes and not labels to print in the README:

- Visual app: existing identity, short purpose, preview, setup, usage, development
- CLI or script: purpose, setup, one working example
- API or service: purpose, setup, configuration, first use
- Library: purpose, install, one integration example

Open with the real name and a short purpose or result. Keep an H1 of the real name when the mark is a symbol or icon. Skip a duplicate H1 only when an existing wordmark already is the title.

That opening description must not mix in technologies, internals, limits, persistence details, or secondary operational notes. When the stack helps the reader, show it as technology badges (see [Branding](#branding)). Add a `Stack` section only when it states something the badges cannot and that matters for running or using the project, such as a required version the setup does not provide, or alternatives with different roles. Do not list the full dependency tree.

Preserve and use an existing logo, screenshot, GIF, or video when it helps present the project. Do not invent assets or add image placeholders. Skip redundant images, decorative badges, and oversized banners. Keep badges that are useful and verifiable.

Do not give each question its own heading. Prefer familiar one-word titles such as `Setup`, `Config`, `Usage`, `Development`, `Docs`, and `Limits`. Use a longer name when it is clearer, such as `Contributing`. Preserve established project headings when they already work.

Main sections are H2. Use H3 only when a split helps. Do not go deeper. Do not add a table of contents on a short README.

Omit a section with nothing useful to say. Never create empty or artificial sections. Merge closely related sections when that improves clarity. Split `Setup` from configuration only when the split helps.

Do not repeat the same fact in the opening, `Features`, and later sections. Link to specialized docs instead of copying them. Keep critical information even when it adds length.

Optional sections such as `Features`, `Preview`, `Export`, `Architecture`, `Deploy`, `Contributing`, and `License` belong only when they are useful and supported by the project.

- `Preview` — one existing screenshot, GIF, or demo that materially helps; place it immediately after the opening when it earns a place
- `Features` — only if the opening and preview are not enough; short distinguishing capabilities, not an inventory; do not bury `Setup`
- `Architecture` — the components and how they connect, in whatever form reads fastest: a shallow tree when the top-level folders are the components, short bullets with paths when they are not, and a small Mermaid diagram when several processes talk over the network, built from the real compose, ports, or routes; add one line on how they connect when the form does not show it; not a deep file tree and not a copy of `docs/` or `AGENTS.md`
- `Docs` — one real resource per item, with a descriptive link and a short description; do not present inaccessible document or design names as links
- `Contributing` — point to `CONTRIBUTING.md` when it exists; include confirmed instructions only when they are needed; do not invent contribution policy or generic contributor text
- `License` — only the project's actual license

Order sections along the reader's path: understand, run, use, then internals and reference. A common default is the opening with badges, `Preview`, `Features`, `Setup` with its configuration, `Usage`, `Architecture`, `Development`, `Limits`, `Docs`, `Contributing`, and `License`. It is a starting point, not a template. Skip what the project lacks, keep an existing order that already works, and move a section when the project needs it.

### Branding

Use existing assets only. Do not generate, invent, or redesign logos or screenshots. Build badges only from verifiable sources. Do not force branding onto a project that has none.

- **Logo:** include the official logo when a suitable repo asset exists. Use a repository-relative path and preserve aspect ratio. Prefer a symbol or icon (~100–120px wide, centered above the H1) over a wordmark that repeats the title. Do not stack a large wordmark and an H1 of the same name. Use Markdown or minimal HTML only when needed for that mark.
- **Badges:** optional. Include only verifiable, useful ones, and do not invent badge URLs or metadata. Center them below the opening with minimal HTML, one line per group:
  - **Version:** only for a published package or release, from the real registry.
  - **Technology:** one badge per primary technology confirmed in a manifest or service image, such as the language, framework, database, or AI provider. Use the shields.io static badge with the brand color and its simple-icons logo. When simple-icons has no icon, keep the name and color without a logo; do not invent one. Leave out lint and format tools, secondary libraries, and native bindings.
  - **Compatibility:** for a tool that works on other projects, one badge for the languages or platforms it supports and one per integration it ships, such as a Claude Code plugin or an MCP server, when the code confirms each.

  Skip CI and license badges; GitHub already shows the checks and the license. A project's own companion component is not a technology badge; name and link it in the text, where its role can be said.

## Text

Every section, paragraph, list, table, and code block must help the intended reader understand or use the project at README level. Prefer removing low-value text to explaining it more elegantly.

Do not include: exhaustive feature inventories, full dependency lists, large directory trees, endpoint catalogs, complete shortcut tables, implementation walkthroughs, generic framework explainers, repeated architecture, marketing, generic disclaimers, notes about unused optional tools, unnecessary version detail, redundant install paths, or filler introductions.

Keep requirements, consequences, and restrictions that are needed for correct use. Put essential conditions next to the matching action. Group larger detail in its own section or point to existing documentation. Do not drop important information only to shorten the README.

Direct, natural, and technical where the subject needs it. Clean Markdown. No marketing, superlatives, generic claims, or statements without evidence.

New README: no emoji in headings. Existing README: at most one emoji per heading only if the file already uses emoji there. Never in paragraphs, commands, or lists. Do not replace words with emoji.

### Blocks

- One main subject per paragraph.
- One main action per step.
- Numbered lists for sequences.
- Bullets for independent items.
- Tables for comparable data or short relationships.
- Paragraphs when an explanation needs continuity.

Separate independent facts that are currently packed with punctuation. Semicolons, dashes, and parentheses are allowed. Do not use them to stack instructions, requirements, and exceptions.

Put a blank line between blocks, and inside a list item that has extra explanation. Markdown needs a blank line to separate blocks; a single newline is not enough.

Do not use repeated `<br>`, horizontal rules, or decorative HTML to fake spacing.

Do not turn every sentence into a bullet, or every simple step into a heading.

Optimize for how the README reads on GitHub. GitHub controls fonts, margins, and heading styles — improve scanability through structure and density, not custom CSS. Keep logo, badges, and preview media proportional. Prefer short, visually distinct sections. Avoid decoration without information.

### Emphasis

- **Bold** for a targeted action or concept.
- Inline code for commands, paths, parameters, and identifiers.
- Links with descriptive names.

Do not fill a paragraph with bold, inline code, or parenthetical asides.

## Commands

Present one complete, coherent primary path. Use the project's real names, paths, commands, arguments, and flags. Identify a command's purpose when it is not obvious.

Group commands that run in sequence. Split commands with different purposes when that makes lookup easier. Do not fragment a simple sequence into several fences. Fence snippets with the right language. Match project style.

Keep install, run, test, and build distinct. Put each with the section that matches its purpose.

Avoid long comments or artificially aligned comments inside code fences.

Show the shortest path to a working run, including required runtimes and external services. Keep examples short, complete for their job, and easy to adapt.

Do not invent output, endpoints, test commands, or features. Do not say a command was run when you only read files. Do not run destructive commands, or commands with external effects, as checks.

A value the operator must supply, such as an API key, may appear when the example needs it. Mark it as a placeholder, say how to obtain it, and never include a real secret. A real configuration parameter is not an editorial gap.

## Missing information

Do not ship editorial gaps: `TODO`, `TBD`, "coming soon", "add description here", empty sections, unfinished tables, empty links, links to `#`, invented URLs, generic repository names, or unconfirmed contacts.

Search the sources first.

If a fact is required for the README to be correct or for someone to run the project, ask before finishing. Group related questions and say briefly what must be decided.

If a fact is optional, omit it. Do not ask optional questions to fill a section.

## Revise an existing README

Keep correct facts, specific instructions, and necessary warnings. Reorganize, tighten, and update the text to current behavior. Do not drop an important detail only to make the file shorter. Keep existing heading names when they are already clear and conventional.

## Verify

Before delivering:

- Check the README against the sources you read.
- Check names, paths, commands, links, and media paths as far as access allows.
- Confirm the opening states purpose clearly.
- Confirm requirements and first use are easy to find.
- Confirm each section has a distinct job.
- Confirm install and usage steps are in order and sufficient to run the project.
- Split steps that mix several actions, and unpack independent facts compressed onto one line.
- Confirm images, lists, tables, and code blocks help reading, including at a narrow width.
- Remove repeated facts, empty sections, fake links, invented badges, placeholder media, and editorial placeholders.
- Confirm each technology badge's logo renders; shields.io returns the badge without it when the icon does not exist.
- Confirm essential run requirements are still there.
- Confirm the outline matches this project — not a generic template.

When a renderer is available, inspect the rendered Markdown. When it is not, review the structure and do not claim a visual check.

Tell the user what you could not verify. Do not claim tests you did not run.

## Examples

**Split a packed step.** Do not write: `Copy .env.example to .env and set API_KEY; skip this if you already have a key (never commit .env).`

Write:

```markdown
1. Copy `.env.example` to `.env`.
2. Set `API_KEY` in `.env`.

Skip these steps if `.env` already exists.

Do not commit `.env`.
```

**Docs as one resource per item.**

```markdown
## Docs

- [HTTP API](docs/api.md) — endpoints and auth
- [Deploy](docs/deploy.md) — production rollout
```

Do not turn inaccessible design files into links.

**Visual app.** Centered symbol (~100–120px) above the H1 when a real icon exists; one or two sentence purpose with no stack or internals in that sentence; technology badges below it when the stack helps, instead of a `Stack` section; existing UI capture in `Preview` right after the opening; then `Setup`, `Usage`, and `Development` if this repo has them. Omit `Features` when the screenshot and intro are enough.

**CLI or script.** Purpose, `Setup`, and one working example with the manifest's real commands. No `Features`, `Stack`, or `Preview` unless they earn a place. A one-file script needs no branding.

**App with env and a service.** Keep the current language and any service warning. Merge requirements and variables into `Setup` unless the project already splits them usefully. Fake key plus where to get a real one. Start command in `Usage`. Ask only if a required URL or variable is missing.

**Library with existing docs.** Opening, install, one integration example, and `Docs` links. Do not copy architecture or API catalogs into the README.
