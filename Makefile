# The one place this repository's checks are defined. The agents' hooks in tools/hooks, CI and
# people all run these targets, so a check is written once.
#
#   make check-fast            seconds, no network: what a session has to pass before it stops
#   make check-full            check-fast, then the HTML validator, shellcheck and the tests of the
#                              hooks and tools: what CI runs
#   make lint-file FILE=path   the quick check for one file, run after each edit
#   make test                  the unit tests and, once there are any, the acceptance tests

HTML_VALIDATE := html-validate@11.21.1
SHELL_SCRIPTS := tools/hooks/guard-paths.sh tools/hooks/lib.sh tools/hooks/lint-changed.sh \
	tools/hooks/stop-check.sh tools/blast-radius tools/lint-file tools/oracle-guard-ci \
	tools/path-guard-ci tools/test-kit tools/ticket

.PHONY: check-fast check-full check-html check-kit check-shell lint-file test

test:
	python3 -m unittest discover -s .github/scripts
	if [ -d tests/acceptance ]; then python3 -m unittest discover -s tests/acceptance; fi

check-fast: test
	python3 .github/scripts/games.py --check
	python3 .github/scripts/darktide.py --check
	python3 .github/scripts/valheim.py --check
	python3 .github/scripts/check_repo.py

# Fetches the validator from npm, so it has a CI job of its own and is not part of check-fast.
check-html:
	git ls-files -z '*.html' | xargs -0 npx --yes $(HTML_VALIDATE)

check-shell:
	shellcheck -x $(SHELL_SCRIPTS)

# The hooks and tools against made-up hook input and throwaway repositories. Some seconds, so not in check-fast.
check-kit:
	tools/test-kit -q

check-full: check-fast check-html check-shell check-kit

# FILE comes from the environment, where make puts it, and not through make's own expansion.
lint-file:
	@tools/lint-file "$$FILE"
