# Pre-commit review

Apply to **`git diff --cached`** immediately before each `git commit`, and to the diff a message is based on. If anything blocks a commit, unstage offending paths and fix before retrying.

## Sensitive paths (usually do not commit)

- `.env`, `.env.*`, `*.pem`, `*.p12`, `*.key`, `id_rsa`, `id_ed25519`
- `credentials.json`, `secrets.yaml`, `*.secret`, `**/secrets/*`
- Local override files teams often gitignore: `*.local`, `config.local.*`
- User-specific or machine paths pasted into source (home dirs, absolute paths to private mounts)

If the file **must** be tracked, ensure only non-secret placeholders (`.env.example`, sample configs with fake values).

## Sensitive content in the diff

Scan added lines for patterns such as:

- AWS keys (`AKIA…`), long-lived API tokens (`sk-`, `ghp_`, `github_pat_`, `xoxb-`, etc.)
- `Bearer ` followed by a long token, `password=`, `api_key=`, `private_key`
- PEM blocks (`BEGIN PRIVATE KEY`, `BEGIN RSA PRIVATE KEY`)
- Database URLs with embedded passwords

Also private data: personal emails, phone numbers, customer records, or real user data pasted into fixtures.

Report the file, line, and kind of secret. Never repeat the value in commit messages or chat.

## Junk and noise

- Build artifacts: `dist/`, `build/`, `__pycache__/`, `.pytest_cache/`, `node_modules/`, `*.pyc`, coverage output
- IDE/editor droppings: `.DS_Store`, `*.swp`, `.idea/` (unless the repo tracks them on purpose)
- Debug logs, dumps, large binaries added by mistake
- Accidental whole-file reformat or unrelated drive-by edits bundled with a feature — split commits instead
- Scratch files an agent created in this session that the project does not keep (notes, temporary plans, logs)

Compare against `.gitignore`. Ignored paths stay out, even when a tool or skill says to commit them. If a path should be ignored, unstage it and suggest the `.gitignore` entry; do not change `.gitignore` beyond the request.

## Lockfiles and generated files

- Commit lockfiles (`package-lock.json`, `poetry.lock`, etc.) only when the repo already tracks them and the change is intentional
- Generated registries or codegen output that the repo tracks: commit them with the change that requires them, in the same commit (e.g. brantz `catalog/registry.json` with the catalog edit)
- Do not commit local install state (e.g. project lockfiles meant to stay local) if docs or `.gitignore` say otherwise

## Staging hygiene

- Prefer explicit paths: `git add src/foo.py catalog/registry.json`
- For partial files: `git add -p` / patch staging when one file mixes two intents
- To fix a bad index: `git restore --staged <path>` — never `git add .` to overwrite judgment
- Untracked files: confirm they belong in the repo; untracked secrets should be deleted from disk or moved, not committed

## When blocked

1. List blocking paths or hunks in plain language
2. `git restore --staged` for those paths
3. Suggest `.gitignore`, env example files, or splitting commits
4. Re-run `git diff --cached` until clean for the intended commit
