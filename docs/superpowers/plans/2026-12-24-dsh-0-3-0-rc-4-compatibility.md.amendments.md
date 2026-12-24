# Plan Amendments — dsh-md-studio DSH 0.3.0-rc.4 Compatibility

## A-001 Actual fork repository is `oliverkim5017/dsh-md-studio-forked`

- Date: 2026-12-24
- Raised by: lead (execution pre-flight)
- Challenge: The approved design and plan name the fork URL `https://github.com/oliverkim5017/dsh-md-studio.git`. Before execution the user created and pushed the fork as `oliverkim5017/dsh-md-studio-forked`, and the local repository's existing remote named `main` points at `git@github.com:/oliverkim5017/dsh-md-studio-forked.git`.
- Evidence:
  - `git remote -v` → `main  git@github.com:/oliverkim5017/dsh-md-studio-forked.git (fetch/push)`
  - `git ls-remote git@github.com:oliverkim5017/dsh-md-studio-forked.git` → `e629202... HEAD`, `e629202... refs/heads/main`
  - `git ls-remote git@github.com:oliverkim5017/dsh-md-studio.git` → `ERROR: Repository not found.`
  - Public GitHub API: `oliverkim5017/dsh-md-studio` → 404; `oliverkim5017` exists.
- Proposed revision: use `https://github.com/oliverkim5017/dsh-md-studio-forked` for `package.json` `homepage`, `repository.url`, and `bugs.url`, and `git@github.com:oliverkim5017/dsh-md-studio-forked.git` for `origin`. Keep `upstream` at `https://github.com/BioAIEvolu/dsh-md-studio.git`. All functional requirements are unchanged.
- Impact: metadata and remote URLs only; no product behavior or scope change. This is a factual correction to the repository name the user actually created.
- User decision: not a scope change; the user supplied the actual fork by creating/pushing it before execution.
- New version: not required (original plan stays immutable; ruling recorded here and in the execution ledger).
