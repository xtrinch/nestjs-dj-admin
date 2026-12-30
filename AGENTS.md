# Repository Notes

- Use explicit branch prefixes:
  - `feature/` for new features
  - `fix/` for bug fixes
  - `hotfix/` for urgent production fixes
  - `chore/` for maintenance, tooling, and housekeeping
- PR titles should describe the change directly and should not mention coding agents or use prefixes like `[codex]`.
- Do not add coding agent attribution to commits, PR descriptions, or code: no `Co-Authored-By` trailers for agents and no "Generated with ..." lines.
- Prefer concise PR titles such as:
  - `add MikroORM support`
  - `fix audit log summary wording`
  - `document supported schema adapters`
