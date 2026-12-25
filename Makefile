# The one place this repository's checks are defined. The agents' hooks in tools/hooks, CI and
# people all run these targets, so a check is written once.
#
#   make check-fast            seconds, no network: what a session has to pass before it stops
#   make check-full            check-fast, then the HTML validator, shellcheck, the tests of the
#                              hooks and tools, the pages in a browser, every gate, and the scan
#                              for known vulnerabilities: what CI runs
#   make check-pages           the pages in a browser, against their specs (needs Playwright)
#   make pages-tools           install Playwright and its browser, as CI does
#   make lint-file FILE=path   the quick check for one file, run after each edit
#   make test                  the unit tests and, once there are any, the acceptance tests
#   make gates                 the gates whose analyzers are installed (part of check-fast)
#   make gates-all             every gate; one with an analyzer missing fails
#   make gates-tools           install the analyzers, as CI does
#   make check-deps            what the checks install and the workflows use, listed by Syft and
#                              matched against known vulnerabilities by Grype
#   make deps-tools            install Syft and Grype, as CI does
#   make cooldown-date         the day from which a release is too new for npm to take

# The cool-down: a release is taken into use once it is this many days old ("Upgrades" in
# AGENTS.md). npm and npx read the day from their environment and resolve nothing released on it
# or later, neither a tool named below nor a package it depends on. For the others the number is
# an agreement: the Python tools, Syft and Grype are named by exact version.
COOLDOWN_DAYS := 7
# For a fix of a vulnerability that cannot wait: the day after its release. npm then takes what
# was released before that day, and the cool-down moves on by itself once it has passed it.
COOLDOWN_FLOOR :=
export npm_config_before := $(shell python3 -c 'import datetime as d, sys; \
	today = d.datetime.now(d.timezone.utc).date(); \
	print(max(str(today - d.timedelta(days=int(sys.argv[1]))), sys.argv[2]))' \
	'$(COOLDOWN_DAYS)' '$(COOLDOWN_FLOOR)')
# Without a day npm would take the newest of everything, and say nothing.
ifeq ($(npm_config_before),)
$(error COOLDOWN_DAYS and COOLDOWN_FLOOR in the Makefile do not make a day)
endif

HTML_VALIDATE := html-validate@11.21.1
PLAYWRIGHT := playwright@1.63.0
PAGE_TESTS := tests/acceptance/pages
NPM_ANALYZERS := jscpd@5.4.4 fallow@3.59.0 eslint@10.17.0
PY_ANALYZERS := ruff==0.16.9 vulture==2.16
# Syft and Grype: the version, and the SHA-256 of its linux_amd64 archive on GitHub.
SYFT := 1.58.0 8bf6b1b9f1cd0b9eaca595f8f4b45f5d2815850a5b0f78d31fac0023772d24e8
GRYPE := 0.124.0 eac3d7bfde660dcf286c32da3e470e1dd957fe5fe31bf4b32967587b35fb28fe
# Where check-deps puts what it lists, and where deps-tools puts Syft and Grype.
DEPS := .deps
DEPS_BIN ?= $(HOME)/.local/bin
SHELL_SCRIPTS := tools/hooks/guard-paths.sh tools/hooks/lib.sh tools/hooks/lint-changed.sh \
	tools/hooks/stop-check.sh tools/gates/run tools/gates/introduced tools/gates/lib.sh \
	tools/blast-radius tools/deps-scan tools/fetch-release tools/hotspots tools/lint-file \
	tools/oracle-guard-ci tools/path-guard-ci tools/test-kit tools/ticket docs/agentic-coding/apply

.PHONY: check-deps check-fast check-full check-html check-kit check-pages check-shell cooldown-date \
	deps-tools gates-tools lint-file pages-tools test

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

check-full: check-fast check-html check-shell check-kit check-pages gates-all check-deps

# The analyzers behind the gates, at the versions they were tested with. Nothing installs them
# in a session: CI runs this, and so can a person.
gates-tools:
	for tool in $(PY_ANALYZERS); do pipx install "$$tool" || exit 1; done
	npm install --global $(NPM_ANALYZERS)

# Known vulnerabilities in what this repository uses and does not hold: every package the checks
# above install, and the actions the workflows run. The packages go into a directory of their
# own, where nothing runs them: no install scripts, and wheels only. Then tools/deps-scan lists
# the repository with that directory in it, and fails as .gates/grype.yaml says.
check-deps:
	rm -rf $(DEPS) && mkdir -p $(DEPS)/npm $(DEPS)/python
	npm install --prefix $(DEPS)/npm --no-save --no-package-lock --ignore-scripts --no-audit --no-fund \
		$(HTML_VALIDATE) $(PLAYWRIGHT) $(NPM_ANALYZERS)
	python3 -m pip install --quiet --target $(DEPS)/python --no-compile --only-binary :all: $(PY_ANALYZERS)
	tools/deps-scan . $(DEPS)/sbom.cdx.json

# Syft and Grype at the versions the scan was tested with, each taken only if its archive has the
# SHA-256 written above. Nothing installs them in a session: CI runs this, and so can a person.
deps-tools:
	tools/fetch-release anchore/syft $(SYFT) $(DEPS_BIN)
	tools/fetch-release anchore/grype $(GRYPE) $(DEPS_BIN)

# Read from the environment, as npm reads it.
cooldown-date:
	@echo "$$npm_config_before"

# FILE comes from the environment, where make puts it, and not through make's own expansion.
lint-file:
	@tools/lint-file "$$FILE"

# gates, gates-all and gates-report. Included last, so that `make` alone still runs the tests.
include tools/gates/gates.mk
