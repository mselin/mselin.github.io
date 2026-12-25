# <project name>

<One paragraph: what this repository is and who uses it.>

- Checks: `make check-fast` (seconds: types, lint, unit tests) and `make check-full` (CI: end-to-end, mutation, architecture).
- Specs live in `specs/<id>/spec.md`. The tests in `tests/acceptance/` are the oracle for a spec.
- Decisions live in `docs/adr/`.
- Before editing under `src/`, read `.claude/rules/source-style.md`; before editing under `tests/`, read `.claude/rules/tests.md`. Claude Code loads these by itself; other agents follow this line.
