---
paths:
  - "tests/**"
  - ".github/scripts/test_*.py"
  - "tools/test_*.py"
---

# Tests

- `tests/acceptance/` asserts behaviour stated in a spec, through public interfaces only. Each test names the acceptance criterion it covers.
- What a page does is tested in a browser: `tests/acceptance/pages/*.test.cjs`, run by `make check-pages`. A browser test holds the clock and the random numbers itself and never sleeps. It lets a page load this site's own files only, and fails on a request to anywhere else.
- Unit tests sit beside the code they test and need nothing but the standard library and no network.
- A new test class has `Test` in its name. The dead-code gate takes a class in a test file for a test by that.
- Never weaken an assertion to make a test pass. If a test contradicts its spec, stop and report it.
