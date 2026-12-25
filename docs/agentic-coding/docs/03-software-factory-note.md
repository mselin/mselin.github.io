# Agentic software factory: reading note

Compiled 25 Dec 2026. Third note in the agentic-coding series. The first is the reading note on the seven iron rules (`agentic-coding/01-seven-iron-rules.md`, in the Analysis project and in `agentic-coding-bundle.zip`). The second is its implementation note, `claude/agentic-coding-kit.md` in this project. This note reviews the same presenter's pipeline against both, and against published work on software factories.

**Source.** YouTube video, title as pasted: "Software Factory explained by a Senior Engineer (step by step)", <https://youtu.be/WOhJflEz3mY>. Read from a pasted auto-caption transcript only; no slides were seen. The video page could not be fetched, so channel and upload date are unconfirmed. The closing pitch (free training, mentorship, an assessment) matches the funnel of the iron-rules video, so it is assumed to be the same channel. Mentions of Opus 5.5, Fable and "2027" place it in late 2026.

**Kind of source.** One practitioner's pipeline for one product: a monolithic front end, back-end microservices, AWS. No repository and no before/after data. Its numbers (950 end-to-end suites nightly, about $150 per full run, 10 to 20 PRs per developer per day, a 100-turn cap) cannot be checked.

**Transcript repairs assumed.** "fellow" is Fallow; "the applicated" is duplicated; "that code" is dead code; "building quality pipeline" is build and quality pipeline; "dark taping" is Dockerizing; "cloud MD" is CLAUDE.md; "vel skills" is Vercel skills; "sent three pass hog" is Sentry and PostHog; "PIs" is PRs; "automorage" is auto-merge; "pause more attempt" is post-mortem; "VIP coding" is vibe coding. "GitLab" is probably GitHub, since GitHub and GitHub Actions are named later. "Jev", a classification model with type-safe output, could not be identified.

How to read this note: "Critical read" is assessment, not summary. Statements marked *(from memory)* were not re-checked against a source. Proposals marked *(proposal)* are this note's, are not from the video, and are untested.

## Verdict

The video is the iron rules drawn as a pipeline. It adds three real things: an intake stage that reproduces bugs and attaches video evidence, a staging and QA stage after the PR, and a monthly look at where bugs cluster. Its weak points are the earlier ones (no unit tests, no check on test quality, no outcome metric) plus two new ones. An LLM now estimates the blast radius that decides whether a human reads the code, and free text from users now feeds an agent pipeline that can merge.

## The pipeline against the iron rules

| Stage | Iron rule | Assessment |
|---|---|---|
| Triage and refinement: Sentry, Slack and user reports become reproduced tickets with scope, blast radius, priority and size | 3 | New, and the strongest part. A repro video is cheap to verify and the work is toil. |
| Prioritiser and implement agent: CLAUDE.md with stack conventions, vendor-published skills, MCP servers, subagents | 1, 4 | Caching and database conventions in CLAUDE.md are the prose rule 1 said to turn into checks. |
| Build and quality pipeline: ESLint, tsc, Fallow, end-to-end tests, before and after screenshots, a turn cap | 2, 6 | The deterministic layer is now concrete, and a bound on the fix loop exists. The test gaps are unchanged. |
| AI reviewer with separate context; human review by blast radius; auto-merge planned for low blast radius | 3, 5 | Partly answers the earlier objection that drift is made of low-blast-radius changes. The check is still an LLM judgment, not architecture rules as code. |
| Staging smoke subset, QA agent with user-only context, production | 6 | Extends the loop past the PR, which the iron-rules pipeline slide did not. |
| Monthly clustering of closed tickets; post-mortems feed changes to the factory | 7 | This is the hotspot report the first note asked for. Still no removal step. |

## Critical read

**1. The blast-radius label is a guess that gates everything.** The refinement agent estimates it. The label then decides human review and, as planned, auto-merge to production. The first note showed that reach is computable from the dependency graph and needs a criticality weight on top. Here the label is neither computed nor weighted, and a misfiled ticket loses its only human reader.

**2. The evidence is self-reported.** The implementing agent takes the screenshots and videos that stand in for code review. Pulumi's write-up of a similar factory puts the principle as "Don't let any agent mark its own homework", after finding the writing agent lenient on its own output. The AI reviewer here does have a separate context, which is the right shape. The visual evidence does not.

**3. The QA agent is the best new idea, half built.** An agent that knows only the user and the feature is close to StrongDM's scenarios, which are kept outside the codebase so that coding agents cannot see them. Nothing in the video says who writes the 950 end-to-end suites, or whether the implementer can edit them. The oracle question from the first note stays open.

**4. The 100-turn cap is a budget limit, not a quality one.** He sets it to protect the subscription. Dex Horthy's rule of thumb, relayed by Addy Osmani, is that agents hold up for about 3 to 10 steps and lose the thread past roughly 20. The kit escalates after 3 failed stop checks and caps the implementer at 80 turns.

**5. Intake is an injection path.** Free text from users and from Slack reaches agents that hold Sentry, PostHog, Linear and GitHub access, upstream of unattended merges. The pipeline has no security stage. Anonymising production data for agent environments is itself done by an agent.

**6. There is no rollback story.** He plans auto-merge to production and says he does not want feature flags beyond a per-user flag. Canary, staged rollout and revert are not mentioned.

**7. The success metric is skim approval.** His bar for auto-merge is that 99% of PRs look fine when skimmed. That measures the skim. Revert rate and escaped defects per blast-radius class are still missing, so the blast-radius estimates are never scored.

**8. Microservices as the remedy contradicts his own pain.** He recommends moving from monolith to microservices for agent-friendliness, and also says reproducing a multi-service environment for agents gets very complicated. The property agents need is enforced module boundaries, which a monolith with dependency rules provides.

**9. Unit tests and comments, again.** "TDD is a waste of tokens" and "remove all comments" repeat rule 2 and rule 1. Items 1 and 7 of the first note apply unchanged: the complaint is about tests coupled to internals, and names cannot carry the why.

**10. Formal verification is misdescribed again.** His example, no two payments within five seconds, is a runtime invariant or a rate limit. The claims about the Bend language were not checked.

**11. The cost claim sits badly with the rest.** A personal Max subscription is said to be enough, while one model is used for everything, loops run to 100 turns and a full test run costs about $150. StrongDM's stated heuristic is $1,000 per engineer per day in tokens. He notes himself that current prices are subsidised.

## What it adds to the earlier notes

- **Environment reproducibility is most of the work.** A database copy per branch, a back end that starts on a given ref, preview environments for the front end. Pulumi's rule of a staging twin per client and StrongDM's cloned third-party services are the same investment.
- **A two-speed test split.** Full suite nightly, a critical subset on every merge to staging. This matches the kit's `check-fast` and `check-full`, one level up.
- **Duplication, dead code and complexity as deterministic gates that feed back to the agent.** Adopted; see the next section.
- **Second-order thinking as the engineer's job.** His framing: not "how does this component change" but "what happens when agents apply this pattern everywhere". That is the right question for any convention added to the kit.

## Decision: duplication, dead-code and complexity gates are required

Decided 25 Dec 2026. The motivating failure is from experience, not from the video: agents too often create duplicate helper methods instead of reusing existing ones.

**What each gate catches**

| Case | Caught by |
|---|---|
| Copy-pasted block | Token clone detection |
| Copy with renamed identifiers or changed literals | Clone detection with identifiers and literals ignored |
| A second helper that does the same job with different code | No deterministic tool. See "The helper case". |
| Helper left behind after a refactor, or written and never called | Dead-code detection |
| Logic piled into one function | Complexity threshold |

**The helper case.** The typical agent duplicate is a rewrite, not a paste, because the agent never read the existing helper. Clone detectors do not see it. Four measures, cheapest first:

1. *One home per kind of helper, enforced by path.* CI fails a diff that adds a `*util*` or `*helper*` file outside the agreed directories. Fewer places to look means the agent's search finds the existing one. *(proposal)*
2. *Distinctive wide-scope names.* Item 7 of the first note: search is how an agent finds a helper.
3. *A new-symbol report.* CI lists the exported functions and types a diff adds and posts the list on the PR. It is deterministic and cheap, and it puts duplicates in front of the reviewer. The kit's reviewer agent is already told to flag duplicated endpoints and types. Needs per-stack symbol extraction. *(proposal)*
4. *Similarity search.* Fallow's `similar-code` command does this for TypeScript. It is opt-in and uses a local model, so it is advisory and belongs in a periodic sweep, not in the gate.

**Design rules**

- **Gate on what the change introduces.** A whole-repository threshold is noise on an existing codebase. Fallow's `audit` fails a PR only on findings it introduces. CPD and jscpd report on the whole tree, so wrap them: fail when a clone family includes a file from `git diff --name-only <base>`. *(proposal)* **Superseded for jscpd:** version 5.4.4 has a baseline mode that fails on new clones only, so the kit uses it for every stack and needs neither the wrapper nor CPD. See "Implemented" below.
- **Run it where the agent gets the result.** Put the gate in `check-fast` when the tool is fast enough. The Stop hook then returns the finding with both locations, and the fix becomes "reuse the one at that path". A required CI check is the backstop. In devcontainer-speckit the hook belongs in managed settings, as the kit's fit section says.
- **Lock the verdict.** Every tool here has an inline suppression (`jscpd:ignore-start`, `#pragma warning disable CA1502`, `//nolint`), and the thresholds live in config files. Add those config files to the kit's guardrail ask-rule paths. Fail CI on an agent diff that adds a suppression marker until a human approves it.
- **Exclude tests and generated code from the duplication gate,** or give them a higher token floor. Repetition in tests is often deliberate.
- **DRY is about knowledge, not text.** Two blocks that look alike but change for different reasons should stay separate, and an agent told to deduplicate will merge them. The escape hatch is the human-approved suppression.
- **Complexity limits can be gamed by slicing.** Splitting a function into fragments satisfies the number and produces more of the helpers this section is trying to prevent. Use cognitive complexity where the tool has it and set the hard limit generously. Keep the kit's style rule (over the threshold: a header comment or a split) as the soft tier.
- **Dead-code tools are unreliable around reflection, dependency injection, serialisation and public APIs.** Gate on unused private and internal code, unused files and unused dependencies. Report the rest.

**Tools per stack.** Checked against tool docs on 25 Dec 2026 unless marked. Versions are not pinned here; check the release pages when wiring.

| Stack | Duplication | Dead code | Complexity |
|---|---|---|---|
| TypeScript, JavaScript | Fallow `dupes` (also CSS, Vue, Svelte, Astro) | Fallow `dead-code`: unused files, exports, types, members, dependencies | Fallow `health`: cyclomatic and cognitive counts per function |
| C# | PMD CPD | Analyzer rules for unused private members, IDE0051 and IDE0052 *(from memory)*. Nothing first-party for unused public members. | CA1502. Off by default; default threshold 25; set it in `CodeMetricsConfig.txt`, for example `CA1502: 10`. |
| Java | PMD CPD, with `--ignore-identifiers` | PMD unused-private rules *(from memory)* | PMD CyclomaticComplexity and CognitiveComplexity rules *(from memory)* |
| Go | golangci-lint `dupl` | golangci-lint `unused` | golangci-lint `gocyclo`, `gocognit`, `cyclop` |
| Python | jscpd or CPD | vulture. Findings carry a confidence value and it exits 3 when it finds dead code. Ruff has no whole-program unused detection. | Ruff C901 |

- **Fallow.** MIT, Rust, no AI in the analyzer. `audit --base <ref>` is the changed-code gate; `--save-baseline` and `--baseline` exist for full runs. Exit 1 on error-severity findings or an audit fail. It ships an MCP server. The README copy read was from October 2026.
- **PMD CPD.** Exits with status 4 when it finds duplication. `--minimum-tokens` sets the size floor; the Maven plugin's default is 100. `--ignore-identifiers` and `--ignore-literals` catch renamed copies. Languages include C#, Java, Go and Kotlin.
- **jscpd.** Version 5 has a Rust engine and lists 224 formats. `--threshold` is a percentage of the whole tree and exits 1 above it, which is the wrong shape for a per-change gate without the wrapper above. Version 4 exits 0 on findings unless `--exitCode` is set. **Correction after running 5.4.4:** `--baseline <file>`, `--new-only` and `--fail-on-new-clones` give a per-change gate directly, and `--ignore-identifiers` with `--ignore-literals` matches renamed copies.
- **golangci-lint.** Configuration is at version 2 (`version: "2"`).

**Implemented, 25 Dec 2026.** The gates are in the kit as `tools/gates/` and `.gates/`, described in `claude/agentic-coding-gates.md`. Run with the real analyzers for Python, Go and TypeScript and inside the Codex sandbox; C# and Java ran against stub binaries only. What running the tools changed from the plan above:

- One duplication engine, jscpd, for all stacks. The table's CPD, Fallow `dupes` and golangci-lint `dupl` entries are not used.
- jscpd's `--baseline-from-ref` and Fallow's `audit --base` create a git worktree and fail where `.git` is read-only, as it is for a sandboxed Codex implementer. The kit reads the base with `git archive` instead.
- Line-based "new issue" filters such as golangci-lint's `--new-from-rev` miss a function that grew more complex and a function left unused in an untouched file. The kit compares whole finding sets at the base and at the change.
- Fallow 4: the config key is `duplication`, complexity findings need `--fail-on-findings` to fail, and the CRAP estimate without coverage data fails most new functions.
- golangci-lint keeps one finding per line and prints paths relative to its config file unless told otherwise.
- For Python the dead-code gate covers public functions too, because vulture cannot tell them apart and change scoping keeps old findings out.

## Research: software factories

**The term is old and its history is a warning.** Bob Bemer coined it in 1968. At Hitachi, late projects fell from 74% in 1970 to 7% in 1974 through standardised practice and training; later tooling investment did not hold that rate. SDC's factory in 1976 to 1978 finished nine of its first ten projects on time and broke on the tenth, where requirements were unfamiliar. Cusumano's finding, as summarised by The Pragmatic Engineer, is that every firm that tried factory concepts hit problems. The lesson that carries over: standard practice helped, and a factory fails on novel requirements.

**Five meanings in circulation.** Asset reuse (1960s to 2000s); an organisational delivery model (the U.S. Army Software Factory, the 2018 DoD usage for CI/CD); a vendor product name; the 2026 agent workflow; and the dark, lights-out variant where no human reads the code.

**The dark end exists and is expensive.** Dan Shapiro's five-level scale puts it at level 5. StrongDM (February 2026) runs on two rules: no human writes code and no human reviews it. It verifies with held-out scenarios, a satisfaction score instead of pass/fail, and agent-built clones of Okta, Jira, Slack and similar services. Simon Willison estimates the spend at about $20,000 per engineer per month and questions whether skipping review is sensible.

**The main counter-evidence is Horthy's.** HumanLayer went lights-off in July 2025. A third outage in November led to a rewrite from scratch. His diagnosis is that models are trained on tests passing, with no penalty for eroding maintainability, and that maintainability has no fast reward signal, so review agents raise the floor without moving the ceiling. He recommends human review before code exists (product, architecture, program design) and vertical slices of 100 to 200 lines, and aims for 2 to 3 times faster, not 10 to 100. He also cites a Faros AI report correlating agent adoption with more incidents per PR, and labels it correlation only.

**A benchmark supports him.** SlopCodeBench (NeurIPS 2026) has agents extend their own solutions across 36 problems and 196 checkpoints. No agent solved a problem end to end, and the best passed 14.8% of checkpoints. Structural erosion rose in 77% of trajectories and verbosity in 75.5%. Prompt interventions improved initial quality and did not stop the decline. This undercuts fixing drift through CLAUDE.md, and it supports the gates above: verbosity and concentrated complexity are what duplication and complexity checks measure.

**The practitioner consensus is autonomy per loop.** Osmani's conditions for running a loop unattended: the check is cheap, frequent and hard to fake, the oracle does not drift, and the loop is short. Auth, billing and public API contracts stay under human eyes. PostHog reports that agents write about 70% of its PRs and that humans skim at least 80% of them. It adds a point the others miss: factories separate deciding what to build from building it, so agents work without product context.

**Lauren Tan wants the term retired.** She called it a "meaningless weasel word" and lists seven layers of checks: codebase shape, static analysis, tests, formal methods, runtime, feedback loop, agent judgment. The first six give the same verdict on the same input, so the work is moving decisions out of the seventh. The build order attributed to her list starts with CI as the only way to merge and with locking the verdict, and connects agents last.

**The other "seven rules".** Pulumi's post by Ewan Dawson (five engineers, nineteen client deployments) is a different list from the iron rules. Relevant here: one staging twin per client, no agent reviews its own work, design for convergence (a way to evaluate output, and each pass must get closer), and run the factory in the cloud, not on a laptop.

**Where the video sits.** Around Shapiro's level 4: agents run the loop and a person skims before merge. It is a light factory that plans to go dark for low-blast-radius changes, which is the per-loop position Osmani describes. What it lacks for that step is what the dark practitioners built first: an oracle the implementer cannot see or edit, and a measured outcome.

## Take and skip, for the kit

| | Item | Note |
|---|---|---|
| Take | Duplication, dead-code and complexity gates | Done in the kit: `claude/agentic-coding-gates.md`. Not yet wired into a devcontainer-speckit project. |
| Take | Triage and repro stage that attaches evidence to the ticket | Sits before `specs/<id>/spec.md`. Needs a reproducible environment first. |
| Take | QA agent given only the spec and a running build | A cheap form of the kit's held-out tests. |
| Take | Hotspot report from closed tickets or `git log` | Done from `git log`: `tools/hotspots`, printed by `/retro`. |
| Skip | LLM-estimated blast radius | `tools/blast-radius` computes it from criticality and reach. |
| Skip | 100-turn cap | The kit's bounds are tighter and escalate to a spec revision. |
| Skip | Stripping all comments; end-to-end-only testing | See items 1 and 7 of the first note. |
| Skip | Auto-merge to production | Not before an outcome metric and a rollback path exist. |

## Open items

- Wire the gates into `check-fast` and CI of a devcontainer-speckit project. This needs the template's current `Makefile` and `managed-settings.json`, which have not been read.
- Run the C# and Java presets against the real .NET SDK and PMD. They have only run against stubs.
- Decide the helper directories per project for the path rule. The kit ships `src/util/` and `tests/support/` as placeholders.
- Build the triage-and-repro stage and the QA agent from the take list. Both need a reproducible running build of a real project.
- Done 25 Dec 2026: the per-change duplication gate (jscpd baseline, no wrapper needed), the suppression-marker check, and gate config behind the guardrail paths.
- Identify "Jev" if the video's slides or description become available.

## Sources

- Pulumi, Ewan Dawson, "Seven Rules for Building an AI-Native Software Factory": <https://www.pulumi.com/blog/seven-rules-ai-native-software-factory/>
- Addy Osmani, "Software Factories, Light and Dark" (20 Jul 2026): <https://addyosmani.com/blog/software-factories/>
- PostHog newsletter, "Can software factories actually work?": <https://posthog.com/newsletter/software-factories>
- The Pragmatic Engineer, "What is a software factory?" (free portion only): <https://newsletter.pragmaticengineer.com/p/what-is-a-software-factory>
- Dex Horthy, "Why Software Factories Fail" (Jul 2026): <https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/wsff.md>
- Simon Willison on StrongDM's software factory (7 Feb 2026): <https://simonwillison.net/2026/Feb/7/software-factory/>
- Stanford CodeX, "Built by Agents, Tested by Agents, Trusted by Whom?" (8 Feb 2026), search summary only: <https://law.stanford.edu/2026/02/08/built-by-agents-tested-by-agents-trusted-by-whom/>
- TestMu AI, "What Is a Software Factory?", for Lauren Tan's seven layers and the meanings of the term: <https://www.testmuai.com/blog/software-factory/>
- Orlanski et al., "SlopCodeBench" (arXiv Mar 2026; NeurIPS 2026). The first arXiv version reports 20 problems and different percentages: <https://arxiv.org/abs/2603.24755>
- Fallow: <https://github.com/fallow-rs/fallow>
- PMD CPD: <https://docs.pmd-code.org/latest/pmd_userdocs_cpd.html>
- jscpd: <https://www.npmjs.com/package/jscpd>
- .NET CA1502: <https://learn.microsoft.com/en-us/dotnet/fundamentals/code-analysis/quality-rules/ca1502>
- golangci-lint configuration: <https://golangci-lint.run/docs/configuration/file/>
- vulture: <https://github.com/jendrikseipp/vulture>
- Ruff C901: <https://docs.astral.sh/ruff/rules/complex-structure/>