---
paths:
  - ".github/scripts/**"
  - "tools/**"
  - "**/*.js"
---

# Source style

Judgment rules only. Anything a linter can check lives in the linter.

- Names: descriptiveness proportional to scope. Module-level names are distinctive enough to search for. Short locals are fine.
- One home per kind of helper: the directories in `.gates/helper-dirs`. Search there before writing a new one.
- A file starts with a comment or docstring saying what it is for and how it is run.
- A long or intricate function gets a header comment giving the approach and why, or gets split.
- No comment that restates code. A comment says why: an invariant, a rejected alternative, an external constraint with a link.
- Usage examples are executable (a test), not prose.
- Rationale for a change goes in its commit message.
