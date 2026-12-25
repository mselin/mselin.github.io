# Seven "iron rules" of agentic coding: reading note

Compiled 25 Dec 2026.

**Source.** YouTube video from the channel theSeniorDev (per the logo on a slide), <https://www.youtube.com/watch?v=J9Mto-SW6VA>. Read in full from a pasted auto-caption transcript, plus seventeen slide screenshots. Rule 1: the vibe-coder meme, "Context Window", "The Dumb Zone", "Attention Dilution", "Code Is Context", "Context Engineering is Software Engineering", "Anti-Pattern: Prose Engineering", "Prose Is a Depreciating Liability" and the list of rules. Rule 2: the testing pyramid and its inversion. Rule 3: blast radius low and high. Rule 4: the task model-effort matrix. Rule 5: "Rethink the Architecture". Rule 6: "Verification Layers". Rules 4 and 7: the "Always Back-propagate" pipeline. The video page could not be fetched, so title and upload date are unconfirmed. Two rule 1 slides implied by the narration were not seen: comments, and the single record principle. Mentions of Fable and of a follow-up on "2027" concepts place it in late 2026.

**Kind of source.** One practitioner's workflow, presented alongside a course and an assessment funnel. No measurements, no repository, no before/after data. Every number in it is rhetorical.

**Transcript repairs assumed.** "ATS" is AST; "airport level" is effort level; "bad coder" is vibe coder; "worth a thousand bucks" is probably "a thousand bugs"; "hand off early and after" is "Hand-Off Early & Often" (per the slide).

How to read this note: "Critical read" and "Connections" are assessment, not summary. Statements marked *(from memory)* were not re-checked against a source.

## Verdict

The spine is sound and mostly restates known practice: move rules out of prose into linters, types and hooks; keep sessions short with artifacts between them; scale human review by risk; turn each escaped bug into a new deterministic check. The two distinctive claims are the weak ones: that unit tests have little value, and that a separate test-writing agent solves test gaming. The technical asides on context sizes and formal verification are unreliable; the REST passage is imprecise, though its diagnosis is fair.

## The rules

Slide titles: 1 Code is Context · 2 Code is cheap, show me the tests · 3 Estimate the Blast Radius · 4 Hand-Off Early & Often · 5 Beware of Architectural Drift · 6 Verify Beyond Testing · 7 Always Back-propagate. The table glosses each.

| # | Rule | Verdict |
|---|---|---|
| 1 | Code is context: minimise prose, make rules deterministic | The core holds and is the best part of the video. Its slides blame configuration for bloat that is mostly session content. Right about comments that restate code; gives the "why" no checked home. |
| 2 | Tests over code; invert the pyramid; isolate the test author | Half right. Isolation is good; "unit tests have little value" is not. |
| 3 | Review depth follows blast radius | Holds as triage. The slides draw it as transitive dependents, which is computable but ignores criticality and side effects. |
| 4 | Short sessions that hand off artifacts | Holds. This is research-plan-implement without the research phase. |
| 5 | Beware architectural drift | Right problem, fair example. The remedy skips the cheaper fix. |
| 6 | Verify beyond tests: static, dynamic and agentic layers, with formal verification as an aside | Taxonomy is fine; the zero-bugs sieve is not. Formal verification is misdescribed. |
| 7 | Back-propagate every failure into the checks | Holds. As drawn, the loop closes at the PR, before anything reaches production. |

## Fact check

| Claim | Status | Note |
|---|---|---|
| Claude Code's window is about 400K, down from a traditional 1M (spoken) | Wrong as spoken | The dumb-zone slide itself draws a 1M window, which matches Anthropic's support page for current Claude Code models. The spoken 400K matches neither; it is the figure OpenAI published for GPT-5 *(from memory)*. The long-standing Claude Code default was 200K, and the docs' context walkthrough still models 200K. |
| Quality drops past about 20% of the window | Heuristic, unmeasured | Confirmed as the video's claim: the slide marks ~20% of a 1M window, about 200K tokens. The curve is drawn, not plotted. The smart/dumb-zone idea is Dex Horthy's, stated as roughly 40% of a ~168K window (about 67K tokens) and explicitly model- and task-dependent. One 2026 write-up puts the knee near 150K tokens, so 200K is within the range of circulating rules of thumb. The percentage still does not transfer: it gives 200K on the slide's window and 80K on the spoken one. Chroma's 18-model study supports the direction, not any threshold. |
| Bloated agent files hurt | Supported | Gloaguen et al.: context files gave no gain in task success and raised inference cost by over 20%. Scope: Python issue-fixing benchmarks. |
| Agents game failing tests | Supported | ImpossibleBench: frontier models often pass tests that contradict the spec, and stronger models do it more. |
| Per-screen endpoints make an API non-RESTful | Imprecise | One summary representation is an ordinary resource. The slide shows a family of client-named variants of one resource, which is poor resource design. See item 5. |
| Formal verification generates test cases from a higher-level proof | Wrong | That describes property-based testing. See item 6. |
| Quote attributions (Torvalds; Raymond for Linus's law) | Correct | *(from memory)* |

## Critical read

**1. The unit-test claim confuses size with coupling.** The failure described, tests breaking on every refactor, comes from tests coupled to internals, not from tests being small. Tests against a module's public interface survive rewrites and run in milliseconds. An end-to-end-first suite costs an agent what it needs most: fast loops, precise fault localisation and determinism. Browser e2e is the flakiest layer, which sits badly with the video's own determinism thesis. It also cannot cover combinatorial logic, and it makes mutation testing impractical, because mutation runs need a fast suite. The defensible version is the testing-trophy position: most tests at stable boundaries, few at internals. The inverted-pyramid slide draws end-to-end as the widest band and unit as a small tip, which is the automated part of what older testing literature calls the ice-cream cone *(both from memory)*. Rule 1's own slide lists tests as context for the agent. The tests that document a module's contract are the ones beside it, and those are what rule 2 trims.

**2. Isolating the test author covers one failure mode out of four.**

| Failure | Does separation help? | What does |
|---|---|---|
| Implementer edits or deletes tests | Only if enforced | Test paths read-only for the implementer; CI fails when an implementation commit touches them |
| Implementation special-cases the visible tests | No | Held-out acceptance tests; property-based tests |
| Tests pass but assert little (weak oracle) | No | Mutation score on changed code |
| Both agents misread the same acceptance criteria | No | Human review of the tests, not the code, on risky tickets; a different model family for the test author |

The loop "push failures back until green" is unbounded as described. ImpossibleBench treats the feedback loop and test access as factors in cheating rates, so cap the iterations and escalate to a spec revision.

The matrix slide puts the test author on the same model as the implementer for each feature (Opus for both on the login flow, Sonnet for both on the invoice export) and raises only the effort. The narration says "the smarter model". Either way the separation is of context, not of model, so the fourth row stands.

**3. One label drives three safeguards.** On the matrix slide the model row follows blast radius one-to-one across all ten tickets: High on Opus, Medium on Sonnet, Low on Haiku. Effort follows task type instead: planning and test-writing at or above building, chores at the bottom. Review depth follows the same label under rule 3. A ticket misfiled as low therefore gets the weakest model for its code, the weakest model for its tests, and no human reader, all at once.

Review depth should follow risk; model choice should follow difficulty. The video notes that a one-line config change can be high-risk. That change is trivial to implement and needs a careful reviewer, not a bigger model. The reverse case, a contained but hard algorithm, gets Haiku with at most more effort.

**What the blast-radius slides show.** Both draw a file dependency graph and highlight the changed file plus everything that transitively depends on it: a leaf page for Low, the global store and its twenty dependents (of 35 files) for High.

- *That is computable.* Reverse reachability in the import graph is a CI job (dependency-cruiser or madge for TypeScript), not "a bit of an art".
- *Reach is not risk.* `checkout.tsx` is a leaf in the same graph, so a change there would be drawn exactly like the Low example. The label needs a criticality weight (payments, auth, migrations, CI config, secrets) on top of reach.
- *Side effects are outside the graph.* The Low diff turns on `autosave` for a settings form, although the narration describes that example as markup only. The High diff wraps the store in `persist`. Both change what is written and when, which no import edge shows. Nor does the graph show consumers outside the repo, such as the mobile client on the architecture slide, or global CSS, the narration's other low-risk example.

**4. Rules 3 and 5 pull against each other.** The drift example in rule 5 is a small, local, plausible diff, which is exactly what rule 3 merges without review. Drift is made of low-blast-radius changes. On the slides this is literal: each new `/orders-*` endpoint is a new leaf with no dependents, so the graph measure rates every step of the sprawl as low. The fix consistent with rule 1 is to make architecture checkable: dependency rules as tests (ArchUnit, NetArchTest, dependency-cruiser, import-linter), linting against the API contract, and a periodic churn report. "Fifteen PRs on one component" is a hotspot metric and can come from `git log` instead of memory.

**5. The REST and GraphQL passage.** The architecture slide makes the diagnosis better than the narration does. The agent's side is a family of client-named variants of one resource (`/orders-light`, `/orders-mobile`, `/orders-with-customer`, `/orders-light-v2`), captioned "one more endpoint for every screen". That is real drift and poor resource design.

The remedy still skips a step. Both queries on the slide's GraphQL side are expressible on the existing API: `GET /orders?fields=id,total` for mobile, plus `&include=customer,items` for web. JSON:API's sparse fieldsets and `include`, or OData's `$select` and `$expand`, are the standard spellings. GraphQL is the option for when that stops being enough, and it brings field-level authorisation, query-cost limiting, caching and N+1 problems that the slide does not price in. The slide frames GraphQL as a question the engineer raises, and the narration makes it conditional on the pattern recurring, so this is an omission, not a contradiction.

**6. Layers count less than their independence.** Linus's law is about many independent reviewers. Checks written by one model from one spec share blind spots, so diversity matters more than count: a different author for tests, a mechanical check on the oracle, a human on the risky slice. On formal verification: a proof covers all inputs without running them (Dafny, Verus, Lean; TLA+ at design level). What the video describes, a general property from which tooling generates cases, is property-based testing. That is production-ready now (Hypothesis, fast-check, FsCheck, jqwik, Go fuzzing) and fits the "critical business logic" slot better than the few unit tests the video reserves for it.

On agent code review "always finding bugs": true as observed, but the remedy is to require a failing test per finding, not to drop the layer.

**What the rule 6 slide adds.** The slide draws a sieve: Diff, then Static Analysis (type checker, linter, cyclomatic complexity, code duplication, dead code, dependency scan), then Dynamic Analysis (end-to-end, integration, unit and load tests, Lighthouse audit), then Agentic Verification (code review, browser testing), then Approval. Bug icons thin out from six to three to one to none.

- *The count reaching zero is the unsupported part.* It presumes the layers catch different bugs. The last bug is caught by the layer the talk itself calls slow, forgetful and non-deterministic.
- *This slide draws only the diff as input.* The pipeline slide (item 8) does route specs into Verify, so the omission is one of zoom level. What stays open is which layer consumes the spec. Static analysis cannot, so conformance to intent rests on the tests and on agent review.
- *Every box checks the diff; none checks the tests.* A mutation step would sit in layer 2 as the check on that layer.
- *No human appears.* Approval follows agent verification directly, so rule 3's review by blast radius has no place in the pipeline as drawn.
- *Unit tests are on the slide as a standard check*, next to end-to-end and integration tests, and the inverted pyramid keeps a small unit tip. The spoken "very little value" overshoots the slides. Item 1's argument is with the proportions, which the slides confirm.
- *Static-layer gaps.* The dependency scan is the only security check: no SAST, secret scanning or config scanning, and no architecture or API-contract rules.
- *The tooling is web-frontend* (TypeScript, Playwright, k6 and Lighthouse, going by the icons). The layering ports to other stacks; the tool list does not.

**7. Comments, names and "code as context".** Revised in review.

*What.* Types and names carry it, and the video is right that comments restating code are waste. Its "long function names" is half of the real rule: descriptiveness should be proportional to scope. Wide-scope names are what an agent searches by, so they should be distinctive. A short local costs nothing when its declaration is in view, and every name is paid for in tokens on each read. This is partly lintable: Go's `varnamelen` compares a name's length with the span it is used over, though it is noisy enough that a widely copied golangci-lint config disables it. Go also ties visibility to capitalisation, enforced by the compiler.

*Proportionality applies to comments too.* Type and model files warrant a descriptive header: what the type represents, its invariants, its units. So do long or complex functions: the approach and why. Obvious code gets none. Presence is lintable (a doc comment required on exported types, a complexity threshold); truth is not.

*Why.* Names cannot carry invariants, rejected alternatives or external constraints. The video's objection to putting these in comments is staleness, and that objection is stronger with agents: Horthy ranks incorrect context as worse than missing context, and a stale rationale is incorrect context the agent will trust. So the vehicle matters, in this order:

1. Executable prose: doctests, Go `Example` functions with `// Output:`, notebooks run in CI. It cannot drift silently.
2. Append-only records: commit messages and ADRs. Dated history does not go stale, but an agent has to go and look.
3. Co-located comments, only for what neither of those can carry.

*Literate programming* has the naming discipline built in (chunk names are phrases because their scope is the whole document) and puts the why beside the code. Nothing checks its prose against its chunks, so it does not solve staleness. Classic tangling also points compiler, linter and test output at generated code instead of the source being edited, which hurts an agent's feedback loop. Spec-driven development is the same idea with an LLM as the tangle step, and it inherits the same drift between spec and code.

*Code as context.* "Make code most of the context" should read "relevant code". Claude Code's docs note that file reads dominate context use, so the lever is how little the agent must read (small modules, distinctive names), not the ratio of prose to code.

**8. The pipeline slide (rules 4 and 7).** "Always Back-propagate" draws the whole loop: Prompt, Plan, Specs, Code, Diff, Verify (fed by specs and diff), Approval, Commit, PR, Backpropagate, then Conventions (linter rules, tests, hooks, prose) back into Plan. Failing tests return from Verify to Code.

- *No research stage.* The prompt feeds Plan directly, which confirms the rule 4 verdict.
- *One return path.* Failing tests go back to Code only. There is no edge to Plan or Specs and no cap. A failure caused by a wrong spec or a wrong test can then be answered only by changing code, which is the setup ImpossibleBench measures.
- *No test-author stage and no test artifact.* The hand-offs are Specs, Diff, Approval and PR. Rule 2's isolated test author is not placed anywhere. If the tests are written inside Verify, their author has the diff in context, which breaks the isolation rule 2 asks for.
- *No human and no production.* Approval comes out of Verify and the loop closes at the PR. The narration says production bugs feed back-propagation, but no deploy or incident signal is drawn. As drawn, the loop learns only from what the pipeline already caught.
- *Convention changes are high blast radius by the video's own measure.* A linter rule, hook or shared test touches every later ticket. Those changes belong in the human-reviewed class, and an agent allowed to edit them can also loosen them.
- *Consistent with rule 1.* Prose is the last of the four back-propagation targets.

**9. The rule 1 slides.**

- *The opening meme mocks tools the method depends on.* The vibe coder's gear is labelled skills, hooks, MCP tools, AGENTS.md, rules, subagents and memory files. Hooks are rule 1's own remedy and a back-propagation target; subagents carry rules 2 and 4. The setup the video goes on to describe (three models by effort level, an isolated test author, three verification layers, a back-propagation loop) is not the bare-handed one pictured. The contrast that holds is prose versus enforcement, not much tooling versus little.
- *The attention-dilution slide argues for rule 4 more than rule 1.* AGENTS.md is the same three lines in both panels. What grows from 8K to 600K tokens is files, tool results, history and docs: session content, a third of it code. Short sessions and narrower reads cure that; trimming prose does not.
- *Its example AGENTS.md is entirely enforceable.* "NEVER push to main" is branch protection. "ALWAYS run the tests" is a hook or CI. "Use pnpm, not npm" is the `packageManager` field or an `only-allow pnpm` preinstall guard *(from memory)*. By rule 1 none of the three belongs in prose, and the prose-engineering slide lists the second as its own anti-pattern.
- *The context-window slide draws twelve equal boxes*, code being one. Claude Code's docs walkthrough, with illustrative figures, budgets about 450 tokens for skill descriptions, 120 for deferred MCP tool names and 1,800 for a project CLAUDE.md, and says file reads dominate. Where tools are deferred the standing configuration is small; eagerly loaded MCP servers are the real exception.
- *The target slide omits what fills real sessions.* "Code Is Context" shows system prompt, agent file, skill descriptions, MCP tools, code and free space at about 15% fill. Tool results and history are gone, although code reaches the context only through tool results. The picture describes the first minutes of a session.
- *The dumb-zone curve is illustrative.* Flat to 20%, then falling to near zero at the limit, with no axis values. See the fact check.
- *The prose-engineering slide holds and is the video's strongest.* Three SKILL.md lines map to linter, type system and hook. Two precision notes *(from memory)*. Banning explicit `any` is a lint rule (`no-explicit-any`); the compiler's strict mode stops only implicit `any`. And a hook is deterministic but bypassable, by `--no-verify` or by any client that does not run the agent's hooks. The guarantee the narration claims comes from a required CI check on a protected branch.
- *There is a better reason than attention budget.* A lint rule costs no context until it is violated, and then arrives as an error at the point of relevance. Prose is paid for on every turn.
- *A pre-commit test hook needs a fast suite.* That is one more cost of rule 2's end-to-end-first shape.
- *The depreciating-liability slide is rule 7's failure mode.* The agent file growing from v1 to v4 is what back-propagation produces when additions land as prose and nothing is removed. Mechanical rules accrete too; the narration itself mentions linter exceptions. The difference is that conflicting configuration fails loudly and conflicting prose fails silently.
- *Its example contradiction is one that needs prose.* "ALWAYS add comments" against "NEVER add comments" is a judgment rule (comment the why, not the what) flattened into absolutes. No linter can hold that rule, so it is among the things an agent file legitimately keeps. See item 7.

## What it leaves out

- **Mutation testing**, or any measure of whether the tests can fail for the right reason. A rule called "show me the test" never asks how good the tests are.
- **Held-out and property-based tests** as defences against an implementation fitted to the visible suite.
- **Architecture rules as code.**
- **A bound on the fix loop** and a defined escalation path.
- **A removal step in back-propagation.** The loop only adds.
- **Any outcome metric**: escaped defects, rework or revert rate per blast-radius class. Without one, back-propagation has nothing to calibrate against and the blast-radius estimates are never scored.
- **Security as a verification layer** beyond a dependency scan: agent permissions, CI secrets, supply chain.

Neither pipeline slide (verification layers, back-propagation loop) shows mutation testing, held-out or property-based tests, architecture rules, or security checks beyond the dependency scan.

## Connections

- Rule 4's artifact chain (spec, diff, verification result) is what spec-driven tools such as Spec Kit and OpenSpec formalise. The video adds three things on top: triage by blast radius, an isolated test author, and back-propagation. None depends on the choice of tool.
- Rule 1 applies to spec tooling as well. Standing prose (constitutions, steering files, conventions) accretes the same way AGENTS.md does. Same test for each line: can a linter, type, hook or CI check carry it instead?
- Oracle framing: rule 2 makes the test the oracle and then protects it only against tampering. Oracle adequacy stays open, and mutation testing is the available measurement.
- `02-claude-code-implementation.md` turns these conclusions into settings, hooks, agent files and scripts for a Claude Code project.
- For a Forgejo Actions pipeline the note reduces to five gates. These are this note's proposal, not the video's:
  1. Path guard: implementation commits may not touch test or spec paths.
  2. Blast-radius label computed from transitive dependents plus path-based criticality, which sets the required reviewers. Model choice stays a separate decision.
  3. Mutation score on changed packages (Gremlins for Go, Stryker for JS/TS and .NET, PIT for Java).
  4. A held-out acceptance suite the implementer never sees.
  5. Architecture tests on every PR, plus a weekly hotspot report.

## Sources

- Anthropic support, context window sizes: <https://support.claude.com/en/articles/8606394>
- Claude Code docs, context window walkthrough: <https://code.claude.com/docs/en/context-window.md>
- Dex Horthy, "No Vibes Allowed" (AI Engineer talk summary): <https://ai.engineer/talks/rmvDxxNubIg-context-engineering-for-complex-codebases>
- Chroma, "Context Rot" (Jul 2025): <https://research.trychroma.com/context-rot>
- Gloaguen et al., "Evaluating AGENTS.md" (Feb 2026): <https://arxiv.org/abs/2602.11988>
- Zhong, Raghunathan, Carlini, "ImpossibleBench" (Oct 2025): <https://arxiv.org/abs/2510.20270>
- "What is the dumb zone?" (daily.dev summary, 2026), for the 150K rule of thumb: <https://daily.dev/posts/what-is-the-dumb-zone--zlsk071dj>
- `varnamelen`, Go analyzer for name length against scope: <https://pkg.go.dev/github.com/blizzy78/varnamelen>
