---
id: 3
name: git-commit
description: Writes commit messages from the real diff and makes safe, well-scoped commits. Use for "suggest a commit message", "commit message", conventional commit, mensagem de commit (text only, index untouched), and for "commit", "stage and commit", "split into commits", comita. Push, branches, PRs, and CI go to github-workflow; no history rewrite unless explicitly asked. Runs git commit only when the user asked to commit, alone or as a step of a larger request.
---

# Git commit

Two jobs, chosen by what the user asked for:

- **Message:** read the diff and return a paste-ready message. Do not stage, unstage, or commit.
- **Commit:** review what will actually enter the commit, stage by path or hunk, write the message, and commit within the authorized scope.

## When to use

- "sugira uma mensagem de commit", "commit message", "conventional commit" → message
- "commit", "comita", "stage and commit", "split into commits", "agrupa em commits" → commit

Not for: `git push`, branches, opening PRs, or CI → `$github-workflow` (or the host's PR workflow, e.g. Cursor `split-to-prs`). Local **multiple commits** from one working tree are in scope. Not for amend/force without explicit ask, or teaching git with no commit intent. Reorganizing commits that already exist (fold, split, reorder) → `$git-rebase`.

## Hard rules

- Never `git config`, `git push`, `--no-verify`, or skip hooks unless the user explicitly requests it
- Never `git add .` or `git add -A` — named paths or patch hunks only
- Never commit credentials, private data, or accidental local files (see [pre-commit-review.md](references/pre-commit-review.md)). When you find a secret, name the file and line and the kind of secret; never repeat its value
- Never `git add -f` a path the repo ignores unless the user names it
- Never force-push to `main`/`master`; warn if asked
- Pre-commit hook failed or auto-fixed files → fix and make a **new** commit, do not amend unless amend rules below apply
- **Amend only** when the user explicitly asked amend, HEAD was created in this session, and the commit was not pushed (or user accepts force push)

### Authorization from a larger request

A request that names committing as one of its steps ("implement the Issue, commit, push and open a PR", "fix CI and push") is the explicit ask to commit for that work. When `$github-workflow` or another flow routes here under that request, commit without asking again. Every rule above still applies. The authorization covers this work's changes only, not unrelated changes already in the working tree.

## Workflow

### 1. Gather evidence (parallel)

```bash
git status
git diff --cached
git diff
git log -20 --format='%s'
```

Large diffs: `git diff --stat` / `git diff --cached --stat` first, then read behavior-changing hunks.

### 2. Which diff

`git commit` records **only the index**. The message describes the index.

| State | Message | Commit |
| --- | --- | --- |
| Something staged | From `git diff --cached`, even when the same files have more unstaged changes | Commit the index; say which unstaged changes stay out |
| Nothing staged | From `git diff` plus untracked files that belong to the change | Stage the paths or hunks of this change, then commit |
| Staged + unstaged, "commit my changes" | — | If it is unclear whether the unstaged part belongs, ask once: index only or include the rest? |
| Index mixes unrelated intents | Say so and propose the split | `git restore --staged <paths>`, re-stage per group, sequential commits |

For a message request, leave the index as it is. Do not stage to "see" the diff.

Before each `git commit`, re-read `git diff --cached` as the source of truth. After each commit, summarize what remains staged and unstaged.

### 3. Review what enters

Run [pre-commit-review.md](references/pre-commit-review.md) on the cached diff before committing, and read the same diff for a message. Decide each path by the request, what is staged, and the project's practice — not by its directory name. Plans, specs, notes, and generated files commit when they belong to this change and the project versions them; ask when that is unclear and it changes what lands.

On a blocker: do not commit; `git restore --staged` the path and explain the fix.

### 4. Group by logical change

- One logical change → one commit, including the files it needs to stay valid (a source change with the generated registry, lockfile, or snapshot it requires; a renamed module with its updated imports)
- Unrelated changes → separate commits (stage subset → message → commit → repeat)
- Every commit should leave the project's own checks passing, as far as you can tell
- If the user insists on one commit, the message must cover the full cached scope

### 5. Write the message

Convention, in order:

1. Explicit project rules (`AGENTS.md`, `CONTRIBUTING.md`, `DEVELOPMENT.md`, commitlint or hook config)
2. A consistent pattern in recent commits (prefix, casing, language, trailing period, body use)
3. Otherwise Conventional Commits: `type(scope): Subject`, scope optional, short imperative subject, body only when it adds context. Examples: `feat: Add CSV import`, `docs: Update README.md`

- **Why** over file lists; group renames and config with the behavior they support
- English unless the project or recent commits use another language
- Avoid `WIP`, `misc`, secrets, and claims that tests passed unless you ran them

Message request: return the text in a fenced block, plus one line on its basis ("from the staged diff; `foo.py` has unstaged changes not included").

### 6. Commit (explicit ask only)

Stage only paths for this commit. Commit with a HEREDOC:

```bash
git commit -m "$(cat <<'EOF'
Subject line here

Optional body.
EOF
)"
```

Return: what was committed, message used, what remains staged/unstaged, and any split still recommended.

## Examples

**Message only.** "Sugira uma mensagem de commit." `src/importer.py` is staged; the same file has an extra unstaged debug print → message from the cached hunks only; note the unstaged hunk is not covered; index unchanged; no `git commit`.

**Message, nothing staged.** Same request, clean index → message from `git diff` and the relevant untracked files; index unchanged.

**Commit with generated output.** Catalog skill edited and `catalog/registry.json` regenerated; README typo fixed too → commit 1: skill + registry (the registry check needs both); commit 2: README.

**Plan file.** "Comita" with `src/foo.py` and `docs/plans/auth.md` unstaged. The project tracks other files under `docs/plans/` and the plan describes this change → both enter. The repo ignores the tree, or the plan is a scratch file from this session that the project does not keep → leave it out and say so.

**Sensitive in index.** `.env` staged with an API key → do not commit → `git restore --staged .env` → report "`.env`: API key on line 3" without the value → suggest `.gitignore`.

## Boundaries

- Push, branches, PRs, and CI → `$github-workflow`
- PR text → `$github-pr`
- Leftovers, shims, or wrap-up cleanup the user asked for, or a review step in a delivery flow → `$integrity-review` first; this skill does not run that pass on every commit
- CI secret scanning is not replaced by this skill — last human/agent gate before local commit
- Repo **hooks** (e.g. Cursor `hooks.json`, pre-commit) enforce policy deterministically; this skill aligns with them and never bypasses hooks
