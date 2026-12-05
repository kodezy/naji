---
id: 19
name: code-style
description: Applies spacing-by-step, symbol names, formatting, and in-file organization (public-first member order) when the user asks for readability or when this task is already writing or editing project code. Use for estilo, legibilidade, espaçamento, formatação, code style, public-first. Not for chat without code, module boundaries (code-architect), wrap-up vs sibling files (integrity-review), or study lessons (study-material, study-generator).
---

# Code style

Produce code that is easy to read. Visual organization follows the reasoning.

Apply this to project files and to code examples in replies or documentation when this skill already applies. These guidelines are enough on their own. Official language and framework documentation applies when a recommendation depends on the version.

## When to use

- User asks for readability, spacing, names, formatting, or member order ("estilo", "nomes", "formatação", "espaçamento", "legibilidade", "code style", "public-first")
- This task is already writing or editing project code — apply preferences in that patch only, not a whole-file restyle

Not for conversation that does not involve code. Placement, boundaries, and dependencies are `$code-architect`. Dead code, leftovers, shims, and symbol names vs sibling files at wrap-up are `$integrity-review`. Study synthesis or saved lessons → `$study-material`, `$study-generator`. Without `$code-architect`, do not invent a new module layout. Limit the edit to the span this task is writing or changing. Do not reorder untouched members only to apply public-first.

Apply these preferences without asking for confirmation when the request is to implement or edit that code and the order below already allows them.

## Principles

- Adapt to the language, version, framework, and project size.
- Preserve behavior in a refactor unless the task asks for a behavior change.
- Keep the change small and tied to the task. Spacing does not open an architecture review.
- Prefer clarity. A reading preference is not a behavior defect.
- Avoid a mechanical rule without a reason, speculative abstraction, and standardization outside the touched code.

Decision order:

1. Semantic correctness, safety, and contracts the task requires.
2. Explicit user instruction and project requirements.
3. Documented local configuration and convention.
4. Idiomatic practice of the language and framework, at the adopted version.
5. Preferences in this skill.

For names, spacing, and formatting, follow the dominant pattern in nearby code when items 1–4 leave a choice. Interleaved private helpers in nearby code are not a project convention that overrides public-first.

Local convention does not justify a defect. If a conflicting instruction would keep the defect, explain the problem and propose an alternative.

When reviewing, classify each note:

- **Correction:** behavior, safety, or contract. On a readability-only request, report it; do not change the return value or contract.
- **Project convention:** an instruction, tool, or documented pattern. Follow it.
- **Preference:** a rule from this skill, when the items above leave a choice. Mark it as a preference. Do not treat it as a defect.

## Flow

Before generating or modifying code:

1. Identify the language, version, framework, and configured tools.
2. Read local instructions and the formatting, lint, type, and compile configuration.
3. Look at nearby code and follow the decision order above.
4. If nearby code and the formatter already produce readable spacing and formatting, keep that for those dimensions.
5. Apply this skill's preferences only where steps 1–3 leave a choice, and only in code this task is writing or editing. For new members and members this task is reorganizing, apply public-first even when nearby code interleaves helpers.

Do not translate syntax, folder trees, or a language-specific member layout from another language. Adapt names and visibility, errors and resources, typing, async, concurrency, and the use of functions, classes, interfaces, traits, or composition. Public-first is the preferred visibility sequence; express it with the language's own mechanisms.

Use the idiomatic feature of the project's version. Do not introduce an incompatible feature or upgrade a dependency only for style.

Before regrouping lines for readability, or when the user asks for a hard-to-read vs grouped comparison, read [references/examples.md](references/examples.md).

## Spacing

A change of step is a good reason for a blank line. Instructions in the same step stay close.

When those steps exist, separate validation, preparation, processing, a final calculation or transformation, persistence or other effects, and construction or delivery of the result. That guides reading. It is not a required script for every function.

Keep together what forms one unit: a condition and the error or return it produces; the calculation of a value and the use of that value; initialization of related accumulators. Do not insert a blank line between a condition and the block it guards. Do not separate every statement. Do not force a block for every step. A simple return does not need a blank line before it.

If the formatter removes or inserts the break, keep the formatter's result.

## Format

- Respect the project's formatter and configuration. Do not fight it for aesthetics.
- Do not change the formatter configuration to make the code look like an example.
- Use the language's indentation and spacing. Separate functions, methods, and types the way the ecosystem separates them.
- Avoid a decorative blank line at the opening or closing of a block.
- Break a signature, call, or structure when that improves reading or when the formatter requires it.
- Avoid a compressed expression, a chained ternary, and several statements on the same line when they make reading harder.
- Keep a simple, idiomatic construction compact when it is already clear.
- Do not fix line width, quotes, semicolons, trailing commas, or the number of lines between declarations.

## Names

- Prefer a direct, specific name that is recognizable in the domain, in the language of the project's symbols.
- In a new project, use the language in which the user described the domain, except for a name the framework requires.
- Use context to cut repetition. Avoid an obscure abbreviation.
- Avoid a vague name (`data`, `temp`, `manager`) when a precise alternative exists.
- Accept a conventional short name in a small scope (`i`, `n`, `err`).
- Do not force one word per variable, function, or type.
- Use the language convention: `snake_case`, `camelCase`, `PascalCase`, or the equivalent.
- Preserve a public name when changing it could break a contract.
- A comment does not translate a name or repeat an obvious instruction. Use it for intent, a constraint, and a decision the code does not show.
- Avoid a banner, a decorative separator, and a numbered comment for an obvious step.

## Organization

- Keep a function or method with an understandable responsibility and a direct flow.
- Reduce nesting when an early return makes the main path visible.
- Extract a function for responsibility, reuse, or clarity. A line count is not enough.
- Do not split into a trivial function. Do not create a class, pattern, or abstraction to organize a few statements.
- **Public-first** is the preferred in-file order for new code and for members this task is reorganizing. Put the public interface before private details: methods, functions, properties, constants, types, and other declarations where public API vs internal implementation is a real distinction.
- Preferred sequence in a type or module, when the language allows it: initialization and constructors in the language's usual place; then the public interface; then protected or internal members; then private implementation and helpers. Within each group, order by responsibility and readability.
- Do not interleave a private helper next to the public member that uses it. Call-site proximity is not a reason to mix visibilities.
- Do not invent visibility modifiers the language does not use. Express the same sequence with exports, naming conventions (`_helper`), and module, package, or crate visibility.
- Exceptions: declaration-order dependencies, framework or generated-code contracts, and an explicit project rule. A helper required above its caller at definition time may sit there.
- In Python, do not introduce `*` only to require a keyword argument. Use a normal parameter if the file and the contract do not depend on that `*`.

```python
class Example:
    def public_method_1(self):
        ...

    def public_method_2(self):
        ...

    def _private_helper_1(self):
        ...

    def _private_helper_2(self):
        ...
```

## Examples for the user

- Use a code block with the language identified. Preserve real line breaks and indentation.
- Do not deliver a whole example compressed onto one line.
- Say whether the example is complete or partial. Do not present pseudocode as executable code.
- Do not omit an essential part of an example announced as complete.
- In a style comparison, the versions have the same behavior. The hard-to-read version stays syntactically valid.
- Do not copy a didactic shortcut into production without judging the context. The grouping example does not define money modeling, architecture, or a fixed number of blank lines.

## Verification

Proportional to the change:

- Run the formatter, linter, types, compilation, or test the project already configures and that fits the change.
- Visual-only change: formatting, lint, and a syntax or compile check. Do not change behavior.
- A test covers changed behavior. Do not create a test that only reproduces the implementation.
- Do not introduce a tool or change configuration for aesthetics.
- Say what ran and what could not be verified. Do not claim a command that did not run.

## Example

Request: "Deixa essa função mais legível."

Identify the language and the formatter. Regroup validation, processing, and result without changing the returned value. Do not extract a class or a folder. Run the project formatter, if one exists, and say that behavior was preserved.

Request: "Mostra um exemplo de calcular o total."

Answer with an identified, grouped block. Mark it complete or partial. Do not wrap the example in a project structure.
