---
paths:
  - "tests/**"
  - ".github/scripts/test_*.py"
  - "tools/test_*.py"
---

# Tests

- `tests/acceptance/` asserts behaviour stated in a spec, through public interfaces only. Each test names the acceptance criterion it covers.
- Unit tests sit beside the code they test and need nothing but the standard library and no network.
- A new test class has `Test` in its name. The dead-code gate takes a class in a test file for a test by that.
- Never weaken an assertion to make a test pass. If a test contradicts its spec, stop and report it.
