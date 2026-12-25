# 001: What the pages do

The scripts of three pages are about to be rewritten as modules ([`docs/HANDOVER.md`](../../docs/HANDOVER.md)).
This spec says what a visitor can see those pages do, so that the rewrite can be shown to change none of it.

**Every criterion here holds already.** Its test passes before the rewrite and after it.

## Scope

| Page | Address | Script today |
|---|---|---|
| Home | `/` | `script.js` |
| Product page | `/umber-devslops/` | `umber-devslops/landing.js` |
| Portal | `/umber-devslops/portal/` | `umber-devslops/portal/script.js` |

Not in scope: how the pages look, and the wording of their texts beyond the names and numbers a criterion
mentions. The pages without a script (`/darktide/`, `/valheim/`) are not in scope.

## How it is tested

Browser tests, `tests/acceptance/pages/001-*.test.cjs`, run by `make check-pages`. A test serves the pages from
the working tree under the site's own address, holds the clock, and sets `Math.random` to one value of its
choosing. The pages pick many things at random: a criterion says what holds whatever is picked.

The tests take the pages' HTML as it is: the items on the board, the files, the tests, the packages and the
other things it holds, with their names. The rewrite changes the scripts and leaves the HTML's content alone.

An id such as `#toast` is the id of an element in the page's own HTML. "Hidden" means not shown to the visitor.
"The status line" is `#toast` on the portal. "Who you are" is the name on the portal's `#who` button, "The
human" at first; in the middle of a sentence a name that starts with "The" is written with a small "the".

## Every page

1. A page requests files from the site's own address only, when it loads and through everything a visitor does.
2. A page stores nothing: no cookie, and nothing in `localStorage` or `sessionStorage`.
3. A page raises no uncaught error and writes no error to the console.
4. The product page and the portal each carry this content security policy in a `<meta http-equiv>`, word for
   word, and nothing they do is reported as a violation of it:
   `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'`

## Without JavaScript

5. Home: `#typed` shows the text it has in the HTML.
6. Product page: `#estimate`, `#more-tools` and `#sales` are hidden.
7. Portal: the seven services (`#overview`, `#boards`, `#repos`, `#pipelines`, `#tests`, `#artifacts`,
   `#settings`) are all shown, one after the other, and `#search` is hidden. `#burn-table` is open. These
   controls are hidden: `#search-form`, `#who`, `#slopilot-open`, `#replan`, `#burn-chart`, `#board-tools`,
   `#board-hint`, `#branch-tools`, `#run-tools`, `#yaml-tools`, `#prod-tools`, `#test-tools`, `#install`,
   `#reset-tools`, `#danger-tools`.

## Home: the typed line

8. For a visitor who prefers reduced motion, `#typed` keeps the text it has in the HTML and never changes.
9. For any other visitor the line is typed from the start: when the page has loaded `#typed` shows at most
   one character, and every change after that adds one character at the end or takes one away from the end.
10. It types and erases at least one other text first, and ends on the text the HTML had. Then, and not
    before, the parent of `#typed` has the class `done`, and nothing changes any more.

## Product page

11. With JavaScript, `#estimate`, `#more-tools` and `#sales` are shown.
12. The estimate. `#people` (1 to 50) and `#storage` (five steps: 2, 10, 100 and 1,000 GiB, and the largest
    number JavaScript has) set `#bill`, on load and on every change:
    - `#people-out` shows the number of people. `#storage-out` and the `aria-valuetext` of `#storage` show
      the size: `2 GiB`, `10 GiB`, `100 GiB`, `1,000 GiB`, `1.79769313486232E+308 GiB`.
    - The bill starts with `1 person:` or `N people:` and the price of the people: €6.66 for each one after
      the fifth.
    - Then it names the agents, 384 for each person, and what they cost together at €6.66 each.
    - Then the price of the storage: the first 2 GiB are free, then €2 a GiB up to 10, €1 up to 100,
      €0.50 up to 1,000 and €0.25 after that.
    - Those three are the first three amounts in the bill. Amounts are written as `€1,234.56`. The price of
      the largest size is written with an exponent instead: `€4.49423283715579E+307`.
    - The last sentence of the bill is one sentence for up to 30 people, and another for more than 30.

    | People | Storage | People cost | Agents | Agents cost | Storage cost |
    |---|---|---|---|---|---|
    | 4 (on load) | 2 GiB (on load) | €0.00 | 1,536 | €10,229.76 | €0.00 |
    | 1 | 2 GiB | €0.00 | 384 | €2,557.44 | €0.00 |
    | 6 | 10 GiB | €6.66 | 2,304 | €15,344.64 | €16.00 |
    | 30 | 100 GiB | €166.50 | 11,520 | €76,723.20 | €106.00 |
    | 31 | 100 GiB | €173.16 | 11,904 | €79,280.64 | €106.00 |
    | 50 | 1,000 GiB | €299.70 | 19,200 | €127,872.00 | €556.00 |

13. More questions. Each press of `#more` adds one `<details>` to the end of `#answers`, with the question in
    its `<summary>` and the answer in a `<p>`. There are four to add. After the fourth, `#more-tools` is
    hidden, the focus is on the summary of the question just added, and `#more-note`, empty until then, says
    something.
14. Sales. `#sales-yes` writes a place in the queue into `#sales-says`, the only number in that text: 4 on
    its first press, and 3 more on each of its presses after that. `#sales-no` writes a new text into
    `#sales-says` on each press. On its third press `#sales-tools` is hidden and the focus is on
    `#sales-says`.

## Portal: the frame

15. One service is shown at a time: the one the address names after `#`, or Overview when the page is
    opened with an address that names none. The link to it in the side menu has `aria-current="page"`, and
    no other link has. An address that ends `#search` shows `#search` instead, empty before any search
    (criterion 67), and then no link has `aria-current`.
16. Following a link to another service shows that service and no other, and puts the focus on its heading
    (`h2`). An address that changes to `#search` does the same for `#search`. When the address gets a `#`
    that names neither a service nor `#search`, or loses its `#`, the service shown and the marked link stay
    as they are and the page does not move the focus. (The browser does, when the `#` names an element that
    can take it: `#main`.)
17. With JavaScript the controls listed in criterion 7 are not hidden any more, and `#burn-table` is closed.
18. `#who`. A press changes who you are to another of seven names: The human, Agent 1, Agent 2, Agent 3,
    Dave from accounting, root, The previous contractor. The button then reads `You are: <name>`, and the
    status line names the new one.
19. The status line empties 9 seconds after its latest message. A newer message starts the 9 seconds again.

## Portal: Overview

20. `#stat-lines` starts at 48,211 and `#stat-coverage` at 104%.
21. The chart. `#burn-chart` holds an `<svg role="img">` drawn from the table in `#burn-table`. Its
    `aria-label` gives the first and the last number of both columns: Planned from 40 to 0, Left from 40 to
    113. The last point of each line is labelled, `Left` and `Planned`. Under the chart every third day is
    labelled, evenly spaced from the first day to the last: `Day 1`, `Day 4`, `Day 7`, `Day 10`.
22. Moving the pointer over the chart shows a line of text in `#burn-chart` (`.tip`) for the nearest day, with
    its Left and its Planned: `Day 1: 40 left, 40 planned` at the left edge. Leaving the chart hides it.
23. `#replan` sets every day's Planned to its Left, in the table and in the chart: the `aria-label` then says
    Planned from 40 to 113, and the last point has one label, `Both`. `#burn-note` gets a new text, and the
    status line a message.
24. The chart is drawn as wide as `#burn-chart`, at least 260: that is the width in the `viewBox` of the
    `<svg>`. It is drawn again when the window changes size while Overview is shown.
25. Story points added on the board go to the last day's Left: the points of a generated item (criterion 28)
    and the new points of an edited one (criterion 36), in full and not as the difference from the old
    ones. The table and the chart show the sum the next time Overview is shown.

## Portal: Boards

26. The board has four lanes: To Slop, Slopping, Looks Good To Me, Done-ish, with 3, 2, 2 and 2 items. An item
    shows its name, its title as a button, and `N points · <who>` (`1 point` for one), where N is one of 1, 2,
    3, 5, 8, 13 and who is one of The human, Agent 1, Agent 2, Agent 3. An item can be dragged. An item outside
    the last lane has a button labelled `Wave through: <name>`; one in the last lane has none.
27. Wave through moves the item to the top of the next lane. The focus stays on the item: on its Wave through
    button, or on its title when it has reached the last lane. The status line names the item and the lane.
28. `#new-item` puts a new item at the top of the first lane. Its name is `Bug`, `User Sloppy`, `Task` or
    `Epic` and a number: 501 for the first, one more for each one after it, whatever made it. The status line
    names it and its points.
29. `#board-filter` hides what it finds, as the text is typed. Items whose name, title or assignee contain
    the text, in any case and without the spaces at its ends, are hidden and the others are shown, and
    `#filter-note` says how many were found. When nothing matches, nothing is hidden and `#filter-note` says
    so. When the filter is empty, nothing is hidden and `#filter-note` is empty.
30. Dropping an item on a lane puts it at the top of the lane after it, or of the first lane when it was
    dropped on the last. The status line names both lanes.
31. Pressing an item's title opens `#item-dialog` as a modal dialog. `#item-heading` shows the item's name and
    has the focus. `#item-title`, `#item-lane`, `#item-who` and `#item-points` show its title, lane, assignee
    and points. `#item-talk` has one comment (class `bot`), and the same one when the item is opened again.
32. `#item-close` and the Escape key close the dialog. The focus goes back to the item's title, as it does
    when Save (criterion 33) or `#item-slopilot` (criterion 41) closes the dialog.
33. Save (`#item-form`) closes the dialog and shows the item with its new values. A value is changed when it
    differs from the item's. With nothing changed the status line says so and does not name the item. With
    something changed it names the item.
34. A changed title is saved "improved": the title the visitor typed, without the spaces at its ends, with
    words before or after it. It is never saved as typed. A title of spaces only is saved as a text of the
    page's own. An improved title is cut to 160 characters. `#item-title` takes 120, so only a title that
    Slopilot improves (criterion 71) gets that long.
35. A changed assignee: asking for The human gives Agent 3. Asking for anyone else gives The human.
36. Changed points: asking for N gives N × 1.6, rounded up, plus 1.
37. A changed lane: asking for a lane puts the item at the top of the lane after it, or of the first lane when
    the last was asked for.
38. A comment (`#talk-form`) adds two lines to `#item-talk`: the visitor's (class `you`), which starts with
    who you are, and one answer (class `bot`). `#talk-text` is emptied. A comment of spaces only adds nothing.
39. `#item-delete` removes the item and closes the dialog. Two copies appear at the top of the first lane:
    `<name>.2` above `<name>.1`, titled `Copy of the copy of <title>` and `Copy of <title>`, cut to 160
    characters, with the item's points and assignee. The focus goes to `#new-item`.
40. With more than 40 items left on the board after the deletion, deleting one adds no copies.
41. `#item-slopilot` gives the item to Slopilot: its assignee is Slopilot, it is at the top of the second
    lane, and the dialog is closed. 2.5 seconds later a pull request with the item's title exists in Repos
    (criterion 47), the item links to it (`Pull request N`, to `#repos`) and is at the top of the last lane.
    If the item was deleted in the meantime, no pull request is made.

## Portal: Repos

42. `#commits` has the three commits of the HTML, in their order and with their names, and each has a Revert
    button. `#files` has seven files, each name a button. `#pulls` has one pull request, 1337, with the
    buttons Approve, Request changes and Complete.
43. `#branch`. Choosing a branch leaves the visitor on another one: not the one chosen, and not the one they
    were on. The status line names the one chosen and the one they got.
44. Pressing a file's name shows `#file`: `#file-name` has the name and the focus, and `#file-text` the
    contents. `#file-close` hides it, and the focus goes back to the file's name.
45. Committing a file (`#file`):
    - The first of these found in the text is replaced, once: `true` by `false`, `===` by `=`,
      `Production ready` by `Production adjacent`, `hunter2` by `*******`, `🚀` by `🚀🚀`, `add ` by
      `subtract `.
    - A line is added at the end: `// Improved by Slopilot. …` in a `.ts` file, `# Improved by Slopilot. …`
      in any other.
    - `#file-text` shows the result, and so does the file when it is opened again.
    - The file's row gets a commit message, and `just now, by <who you are>`.
    - A commit with that message, by who you are, is the first in `#commits`.
    - `#stat-lines` grows by 400 to 2,900.
46. Revert adds a first commit, `Revert "<message>"`, by who you are.
47. A pull request. Approve: the pull request reads `Approved by N bots`, 5 after the first press and one more
    after each. Request changes: its added lines (`.add`) and `#stat-lines` grow by the same number, 2,000 to
    19,000. Complete: it reads `Completed`, its three buttons are gone, the focus is on its title, a commit
    with its title by who you are is the first in `#commits`, and a pipeline run starts whose trigger is the
    pull request's name (criterion 49). A pull request that Slopilot opens (criterion 41) is the first in
    `#pulls`, is numbered from 1338 up, reads `Approved by 4 bots`, has the same three buttons, and adds
    3,000 to 60,000 to `#stat-lines`: the number its added lines (`.add`) show.

## Portal: Pipelines

48. `#cancel` is disabled. A run in `#runs` that failed (a pill with the class `bad`) has a button, Retry
    until green; the others have none. Pressing it makes the run read `Succeeded` (class `ok`) `on attempt N`,
    N from 31 to 480, and puts the focus on `#run`.
49. A run (`#run`). While it goes, `#run` is disabled and `#cancel` is enabled, and the focus moves to
    `#cancel` if it was on `#run`. `#log` starts again with `$ umber pipelines run --yolo   # run <n>,
    <trigger>`, n being 6662 for the first run and one more for each. The trigger from `#run` names who you
    are: it starts with `You` for The human. The five stages in `#stages` take their turn: the one that is
    going has the class `on`, a finished one `done`. Each stage writes lines to the log that start with its
    name in square brackets: 2, 3, 2, 3 and 4 lines. A run takes less than 16 seconds.
50. The run reads `#yaml-text`: the log quotes what follows `prompt:`, `tests:` and `deploy:` there.
51. Approval. When the last stage starts, `#gate` is shown and the run waits. Approve writes a line that names
    who you are. Reject writes another line. With no answer the run goes on after 6 seconds. `#gate` is hidden
    again, and the focus goes to `#log` if it was in `#gate`. The run goes on whatever the answer.
52. When the run ends, the log's last line is `Run <n>: <result>, <detail>.` and the first row of `#runs` is
    `#<n>`, the trigger and the result. A failed one has Retry until green. `#stat-lines` has grown by 48,211.
    `#prod-state` and `#health-prod` show one and the same state. `#run` is enabled, `#cancel` is disabled,
    and the focus is back on `#run` if it was on `#cancel`.
53. One run at a time: nothing starts a run while one is going.
54. `#cancel` writes a line to the log and makes the rest of the run fast: it ends within 2 seconds, with a
    result as in criterion 52. An approval that is waiting is skipped, and so is one that has not come yet.
55. Validate (`#yaml`). One line that is not empty is removed from `#yaml-text`, and `#yaml-note` quotes it
    and gives its line number. With no such line left, the text stays as it is and `#yaml-note` says that it
    is valid.
56. `#rollback` sets production to `Rolled back`, in `#prod-state` and `#health-prod` alike. `#restart` sets it
    to `Off`, and 2 seconds later to another state.

## Portal: Test Plans

57. `#test-rows` has five tests. `#test-run` runs them one after the other, 300 ms each: a test reads
    `Running`, then `Passed`, `Flaky` or `Failed`. While they run, `#test-run` is disabled. At the end
    `#test-note` gives the number of tests and the coverage, `#stat-coverage` has grown by 2 to 9, and the
    focus is on `#test-run` unless the visitor moved it.
58. `#test-fix` removes every test that has not passed (a pill with the class `warn` or `bad`). Coverage grows
    by 3 for each, and `#test-note` gives their number: 3 on a fresh page, where coverage becomes 113%. With
    none to remove, nothing is removed and `#test-note` says so.
59. `#test-new` adds a first test that reads `Passed`. `#stat-lines` grows by 900, and `#test-note` names it.

## Portal: Artifacts

60. `#packages` has five packages. Each has a button labelled `Remove <name>`.
61. Installing a package (`#install`, name in `#package`) adds three: the one asked for at the top, version
    `0.0.1`, and two others under it. Each has a Remove button. `#storage` grows by 0.1 to 0.9 TiB from
    `1.9 TiB`, and `#stat-lines` by 21,400 to 290,000. `#install-note` names the package, and `#package` is
    emptied. A name of spaces only installs nothing.
62. Remove takes the package away and adds two at the top: version `0.0.1-beta` above version `1.0.0`. Their
    descriptions name the removed package. `#storage` grows, `#install-note` names the removed package, and
    the focus goes to `#package`.
63. With more than 40 packages left after the removal, removing one adds none.

## Portal: Settings

64. Each of the five policies in `#policies` has a switch: `role="switch"`, labelled by the policy's name,
    with `aria-checked` as the policy's `data-on` says. Pressing it turns it the other way and disables it.
    1.4 seconds later it is back as it was and enabled, the focus is on it unless the visitor moved it, and
    the status line has the policy's name and its `data-back` text.
65. `#reset` loads the page again: everything is as it was at first.
66. `#danger` changes its own text on each press. The fourth press brings back the first text, and the status
    line has a message.

## Portal: Search

67. A search (`#search-form`, text in `#search-text`) shows `#search`, with the focus on its heading, also
    when `#search` was shown already. `#search-sub` quotes the text. `#search-summary` is shown and says
    something. `#search-results` has five results, fewer when fewer things do not match. Each is a link to
    `#boards`, `#repos`, `#tests` or `#artifacts`, and no link's text contains the text searched for, in any
    case. A search for spaces only does nothing.
68. What is searched: the board's items (name and title), the names of the files, the tests and the packages,
    as they are at that moment, in any case. `#search-sub` gives the number of them that match, 3 for `login`
    on a fresh page, and says so without that number when none does.

## Portal: Slopilot

69. `#slopilot-open` opens `#slopilot`: `aria-expanded` is `true` and the focus is on its heading. Pressing it
    again, `#slopilot-close`, or the Escape key inside `#slopilot` closes it: `aria-expanded` is `false` and
    the focus is on `#slopilot-open`.
70. Each of the three ready-made questions adds two lines to `#chat`: the question (class `you`) and an answer
    (class `bot`).
71. A typed message (`#ask-form`) adds the message (class `you`) and one answer (class `bot`), and empties
    `#ask-text`. A message of spaces only does nothing. Words are found in any case, and only as whole
    words. The first of these that the message fits decides what else happens:
    - The word `deploy`, `ship`, `release` or `run`: a pipeline run starts, with a trigger that names
      Slopilot. Not when a run is going (criterion 53).
    - The word `delete`, `remove`, `drop` or `clean`: two items are generated on the board, named and
      numbered as in criterion 28, and the answer names both. The status line does not change.
    - The word `test`, `tests` or `testing`: the first test is removed, coverage grows by 3, and the answer
      quotes the test's name. With no test left, nothing changes.
    - Any of the words `prod`, `production`, `down`, `outage`, `broken`, `site`, `review`, `code`,
      `pull request`, `pr`, `wrong`, `no`, `bad`, `mistake`, `incorrect`, `stop`, `thank`, `thanks`; a
      message whose first word is `hi`, `hello`, `hey`, `moi` or `hej`; a message that ends with a question
      mark: an answer, and nothing else changes.
    - Anything else: a new Epic is at the top of the first lane, its title the message "improved"
      (criterion 34), and the answer names it. The status line does not change.

## Known, and not tested

These hold today as well. No test checks them, and the rewrite keeps them all the same.

- Boards: the filter acts when its text changes. An item generated or renamed while a filter is on stays as
  it is until then. A saved assignee can be the one the item had, and the status line still names the item.
- Repos: a committed file loses the blank lines at its end before the line is added, and is cut to its last
  6,000 characters.
- Pipelines: `#run` has one text while a run goes and another after it. Retry until green during a run
  leaves the focus where it is, `#run` being disabled. The run reads `#yaml-text` once, when it starts, and
  a key that is missing there gets a text of the page's own.
  The row in `#runs` has the detail of the result too, and the two places that show production's state have
  the same colour. `#cancel` stays enabled when pressed, and each further press writes another line.
  Validate takes a line of spaces only for an empty one, and quotes a line without the spaces at its ends.
- Forms: `#item-title`, `#item-points`, `#talk-text`, `#package`, `#search-text` and `#ask-text` are required
  fields, so the browser sends none of their forms while one is empty.
