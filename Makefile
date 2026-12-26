# The one place this repository's checks are defined. The agents' hooks in tools/hooks, CI and
# people all run these targets, so a check is written once.
#
#   make check-fast            seconds, no network: what a session has to pass before it stops
#   make check-full            check-fast, then the HTML validator, shellcheck, the tests of the
#                              hooks and tools, the pages in a browser, and every gate: what CI runs
#   make check-pages           the pages in a browser, against their specs (needs Playwright)
#   make pages-tools           install Playwright and its browser, as CI does
#   make lint-file FILE=path   the quick check for one file, run after each edit
#   make test                  the unit tests and, once there are any, the acceptance tests
#   make gates                 the gates whose analyzers are installed (part of check-fast)
#   make gates-all             every gate; one with an analyzer missing fails
#   make gates-tools           install the analyzers, as CI does

HTML_VALIDATE := html-validate@11.21.1
PLAYWRIGHT := playwright@1.63.0
PAGE_TESTS := tests/acceptance/pages
SHELL_SCRIPTS := tools/hooks/guard-paths.sh tools/hooks/lib.sh tools/hooks/lint-changed.sh \
	tools/hooks/stop-check.sh tools/gates/run tools/gates/introduced tools/gates/lib.sh \
	tools/blast-radius tools/hotspots tools/lint-file tools/oracle-guard-ci tools/path-guard-ci \
	tools/test-kit tools/ticket docs/agentic-coding/apply

.PHONY: check-fast check-full check-html check-kit check-pages check-shell gates-tools lint-file \
	pages-tools test

test:
	python3 -m unittest discover -s .github/scripts
	if ls tests/acceptance/test_*.py >/dev/null 2>&1; then python3 -m unittest discover -s tests/acceptance; fi

# The gates come last: the Stop hook hands an agent the end of this output.
check-fast: test
	python3 .github/scripts/games.py --check
	python3 .github/scripts/darktide.py --check
	python3 .github/scripts/valheim.py --check
	python3 .github/scripts/kit_zip.py --check
	python3 .github/scripts/css_used.py
	python3 .github/scripts/check_repo.py
	@tools/gates/run fast

# Fetches the validator from npm, so it has a CI job of its own and is not part of check-fast.
check-html:
	git ls-files -z '*.html' | xargs -0 npx --yes $(HTML_VALIDATE)

check-shell:
	shellcheck -x $(SHELL_SCRIPTS)

# The hooks and tools against made-up hook input and throwaway repositories. Some seconds, so not in check-fast.
check-kit:
	tools/test-kit -q

# What the pages do, in a real browser, against the acceptance criteria in specs/. The tests serve
# the pages from the working tree and hold the clock, so nothing here waits or goes to the network.
# It needs Playwright, so it is not part of check-fast.
check-pages:
	@if ls $(PAGE_TESTS)/*.test.cjs >/dev/null 2>&1; then node --test $(PAGE_TESTS)/*.test.cjs; \
	else echo "no page tests yet"; fi

# Playwright at the version the page tests were written with, and its browser. Nothing installs
# them in a session: CI runs this, and so can a person.
pages-tools:
	npm install --no-save --no-package-lock $(PLAYWRIGHT)
	npx --no-install playwright install --with-deps chromium

check-full: check-fast check-html check-shell check-kit check-pages gates-all

# The analyzers behind the gates, at the versions they were tested with. Nothing installs them
# in a session: CI runs this, and so can a person.
gates-tools:
	pipx install ruff==0.16.9
	pipx install vulture==2.16
	npm install --global jscpd@5.4.4 fallow@4.0.1 eslint@10.17.0

# FILE comes from the environment, where make puts it, and not through make's own expansion.
lint-file:
	@tools/lint-file "$$FILE"

# gates, gates-all and gates-report. Included last, so that `make` alone still runs the tests.
include tools/gates/gates.mk
