---
paths:
  - ".github/scripts/**"
  - "tools/**"
  - "**/*.js"
---

# Source style

Judgment rules only. Anything a linter can check lives in the linter.

## A module reads like a text

Literate style: the code is written for the person who reads it, in the order that explains it.

- A module opens with prose, in a comment or a docstring: what it is for, how it is run or loaded, the idea behind how it works, and what it leaves out on purpose. A reader who stops there knows whether to read on.
- The order is the order of the explanation. What the reader came for comes first, the entry point or the main function, then what it needs, in the order it needs it. Python and JavaScript both let a function stand below the code that calls it.
- Each part of a module starts with a sentence or two on why it is there. The names say what it does.
- One idea to a module. A module that needs "and" to say what it is for is two modules.
- A module takes what it needs from another by importing it by name. Nothing is shared through globals.
- Where several modules make one page or one tool, the entry module says in which order to read the others.

## The rest

- Names: descriptiveness proportional to scope. Module-level names are distinctive enough to search for. Short locals are fine.
- One home per kind of helper: the directories in `.gates/helper-dirs`. Search there before writing a new one.
- A long or intricate function gets a header comment giving the approach and why, or gets split.
- No comment that restates code. A comment says why: an invariant, a rejected alternative, an external constraint with a link.
- Usage examples are executable (a test), not prose.
- Rationale for a change goes in its commit message.
