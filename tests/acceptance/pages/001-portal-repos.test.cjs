// Spec 001, the portal's Repos: criteria 42 to 47.
//
// Repos has four parts, and the tests take them in the spec's order: what is there at first, the
// branches, the files, the commits and the pull requests. A test does what a visitor does, presses a
// button or picks from a list, and then reads the tables, the numbers and the focus.
//
// Two things run through all of it. Whatever is done is done by somebody, so the tests do it as The human
// and again as somebody else. And most numbers and messages are picked at random, so the tests run with
// the lowest and the highest random number and ask only for what the spec promises for both.
//
// Not here: the pipeline run that a completed pull request starts, beyond its trigger. The rest of it is
// in 001-portal-pipelines.test.cjs. What Slopilot does to the board item is criterion 41, with the board.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, number, PORTAL } = require('./site.cjs');
const { inSentence, statusLine, linesWritten } = require('./portal.cjs');

const REPOS = PORTAL + '#repos';
const LOWEST = 0;
const HIGHEST = 0.999;

test('criterion 42: Repos starts with three commits, seven files and one pull request, each with its buttons', async (t) => {
  const { page } = await visit(t, REPOS);

  const commits = await commitsShown(page);
  assert.deepEqual(commits.map((commit) => commit.id), ['c0ffee1', 'deadbea', 'bad1dea']);
  assert.deepEqual(commits.map((commit) => commit.message), ["You're absolutely right, reverting", 'Final fix', 'Remove unused login']);
  assert.deepEqual(commits.map((commit) => commit.buttons), [['Revert'], ['Revert'], ['Revert']]);

  assert.equal(await page.locator('#files tr').count(), 7);
  assert.deepEqual(await page.locator('#files tr th button').allTextContents(), FILES);

  assert.equal(await page.locator('#pulls article').count(), 1);
  assert.match(await pull(page, 1337).textContent(), /Pull request 1337/);
  assert.deepEqual(await pull(page, 1337).getByRole('button').allTextContents(), ['Approve', 'Request changes', 'Complete']);
});

// The branches.

for (const random of [LOWEST, 0.5, HIGHEST]) {
  test(`criterion 43: choosing a branch gives another one, neither the one chosen nor the last one (random ${random})`, async (t) => {
    const { page } = await visit(t, REPOS, { random });
    const branch = page.locator('#branch');
    for (const chosen of await branch.locator('option').allTextContents()) {
      const before = await branch.inputValue();
      if (chosen === before) continue;
      await branch.selectOption(chosen);
      const got = await branch.inputValue();
      assert.notEqual(got, chosen);
      assert.notEqual(got, before);
      assertNamesBoth(await statusLine(page), chosen, got);
    }
  });
}

// One branch's name can be the start of another's, so the longer one is taken out before the shorter one
// is looked for.
function assertNamesBoth(text, one, other) {
  const [shorter, longer] = [one, other].sort((a, b) => a.length - b.length);
  assert.ok(text.includes(longer), `"${text}" names ${longer}`);
  assert.ok(text.replace(longer, '').includes(shorter), `"${text}" names ${shorter}`);
}

// The files.

const FILES = ['src/login.ts', 'src-new/login.ts', 'src-new-actually-used/login.ts', 'utils/utils/helpers/utils.ts',
  'passwords.example.txt', 'SUMMARY_OF_CHANGES_FINAL.md', 'README.md'];

test('criterion 44: pressing a name opens the file, and closing it goes back to the name', async (t) => {
  const { page } = await visit(t, REPOS);
  assert.equal(await page.locator('#file').isHidden(), true);
  const seen = new Set();
  for (const name of FILES) {
    await openFile(page, name);
    assert.equal(await page.locator('#file').isVisible(), true, name);
    assert.equal(await page.locator('#file-name').textContent(), name);
    assert.equal(await focusIsOn(page.locator('#file-name')), true, name);
    seen.add(await fileText(page));

    await page.locator('#file-close').click();
    assert.equal(await page.locator('#file').isHidden(), true, name);
    assert.equal(await focusIsOn(fileButton(page, name)), true, name);
  }
  assert.equal(seen.has(''), false, 'every file has contents');
  assert.equal(seen.size, FILES.length, 'every file has its own contents');
});

// Criterion 45's replacements, in the order they are looked for.
const SWAPS = [
  ['true', 'false'],
  ['===', '='],
  ['Production ready', 'Production adjacent'],
  ['hunter2', '*******'],
  ['🚀', '🚀🚀'],
  ['add ', 'subtract '],
];

test('criterion 45: each file as it is gets the first replacement found, once, and a line at the end', async (t) => {
  const { page } = await visit(t, REPOS);
  for (const name of FILES) {
    await openFile(page, name);
    const before = await fileText(page);
    const found = SWAPS.find(([from]) => before.includes(from));
    await commitFile(page);
    assertImproved(await fileText(page), found ? before.replace(...found) : before, name);
  }
});

// Each text holds one of the replacements and all those after it, the last one first and everything twice.
// So what comes first in the text is never what comes first in the list, and there is always a second one
// to leave alone.
for (const [n, [from, to]] of SWAPS.entries()) {
  test(`criterion 45: "${from}" becomes "${to}", once, before anything later in the list`, async (t) => {
    const { page } = await visit(t, REPOS);
    const rest = SWAPS.slice(n + 1).map(([later]) => later).reverse().join('\n');
    const text = (first) => [rest, `a ${first} b`, `c ${from} d`, rest, 'the end'].join('\n');
    for (const name of ['src/login.ts', 'README.md']) {
      await openFile(page, name);
      await page.locator('#file-text').fill(text(from));
      await commitFile(page);
      assertImproved(await fileText(page), text(to), name);
    }
  });
}

test('criterion 45: a text with nothing to replace only gets the line at the end', async (t) => {
  const { page } = await visit(t, REPOS);
  for (const name of ['src/login.ts', 'passwords.example.txt']) {
    await openFile(page, name);
    await page.locator('#file-text').fill('one\ntwo');
    await commitFile(page);
    assertImproved(await fileText(page), 'one\ntwo', name);
  }
});

test('criterion 45: a file opened again shows what was committed', async (t) => {
  const { page } = await visit(t, REPOS);
  await openFile(page, 'src/login.ts');
  await page.locator('#file-text').fill('my own words');
  await commitFile(page);
  const committed = await fileText(page);
  assert.match(committed, /^my own words\n/);

  await page.locator('#file-close').click();
  await openFile(page, 'README.md');
  assert.notEqual(await fileText(page), committed);
  await openFile(page, 'src/login.ts');
  assert.equal(await fileText(page), committed);
});

for (const random of [LOWEST, HIGHEST]) {
  test(`criterion 45: a committed file has a new message and author, a first commit, and more lines written (random ${random})`, async (t) => {
    const { page } = await visit(t, REPOS, { random });
    await asTwoPeople(page, async (me) => {
      const lines = await linesWritten(page);
      const commits = await commitsShown(page);
      await openFile(page, 'utils/utils/helpers/utils.ts');
      await commitFile(page);

      const [, message, when] = await fileRow(page, 'utils/utils/helpers/utils.ts').locator('th, td').allTextContents();
      assert.notEqual(message, '');
      assert.equal(when, `just now, by ${inSentence(me)}`);
      assertFirstCommit(await commitsShown(page), commits, message, me);
      assertWithin(await linesWritten(page) - lines, 400, 2900);
    });
  });
}

const fileRow = (page, name) => page.locator('#files tr').filter({ has: page.getByRole('button', { name, exact: true }) });
const fileButton = (page, name) => fileRow(page, name).getByRole('button', { name, exact: true });
const openFile = (page, name) => fileButton(page, name).click();
const fileText = (page) => page.locator('#file-text').inputValue();
const commitFile = (page) => page.locator('#file button[type="submit"]').click();

// `text` is what is expected above Slopilot's line. Blank lines at the end of a file are not compared: the
// spec says nothing about them.
function assertImproved(shown, text, name) {
  const lines = shown.trimEnd().split('\n');
  const last = lines.pop();
  assert.match(last, name.endsWith('.ts') ? /^\/\/ Improved by Slopilot\. ./ : /^# Improved by Slopilot\. ./, name);
  assert.equal(lines.join('\n').trimEnd(), text.trimEnd(), name);
}

// The commits.

test('criterion 46: Revert adds a first commit that quotes the message, by who you are', async (t) => {
  const { page } = await visit(t, REPOS);
  await asTwoPeople(page, async (me) => {
    // The last commit, then the one that made: a revert can be reverted.
    for (const pressed of ['last', 'first']) {
      const commits = await commitsShown(page);
      const { message } = commits.at(pressed === 'last' ? -1 : 0);
      await page.locator('#commits tr')[pressed]().getByRole('button', { name: 'Revert' }).click();
      const now = await commitsShown(page);
      assertFirstCommit(now, commits, `Revert "${message}"`, me);
      assert.deepEqual(now[0].buttons, ['Revert']);
    }
  });
});

// Every row of #commits. The Revert button stands in the same cell as the message, and is not part of it.
function commitsShown(page) {
  return page.locator('#commits tr').evaluateAll((rows) => rows.map((row) => {
    const buttons = [...row.querySelectorAll('button')].map((button) => button.textContent);
    const copy = row.cloneNode(true);
    copy.querySelectorAll('button').forEach((button) => button.remove());
    const [id, message, author] = [...copy.cells].map((cell) => cell.textContent.trim());
    return { id, message, author, buttons };
  }));
}

function assertFirstCommit(now, before, message, author) {
  assert.equal(now[0].message, message);
  assert.equal(now[0].author, author);
  assert.deepEqual(now.slice(1), before, 'the other commits are as they were');
}

// The pull requests.

test('criterion 47: Approve counts one more bot each time, from 5', async (t) => {
  const { page } = await visit(t, REPOS);
  for (const bots of [5, 6, 7]) {
    await press(pull(page, 1337), 'Approve');
    assert.match(await pull(page, 1337).textContent(), new RegExp(`Approved by ${bots} bots`));
  }
});

for (const random of [LOWEST, HIGHEST]) {
  test(`criterion 47: Request changes adds the same number of lines to the pull request and to the week (random ${random})`, async (t) => {
    const { page } = await visit(t, REPOS, { random });
    await assertChangesAddLines(page, 1337);
    await assertChangesAddLines(page, 1337);
  });
}

for (const somebodyElse of [false, true]) {
  test(`criterion 47: Complete merges the pull request and starts a run, as ${somebodyElse ? 'somebody else' : 'The human'}`, async (t) => {
    const { page } = await visit(t, REPOS);
    if (somebodyElse) await page.locator('#who').click();
    await assertCompletes(page, 1337, 'small fix');
  });
}

for (const random of [LOWEST, HIGHEST]) {
  test(`criterion 47: a pull request that Slopilot opens comes first and works like the other one (random ${random})`, async (t) => {
    const { page, pass } = await visit(t, REPOS, { random });
    for (const [title, name] of [['Rewrite it in Rust', 1338], ['Rewrite it back', 1339]]) {
      const lines = await linesWritten(page);
      await giveToSlopilot(page, title);
      await pass(2500);
      await openService(page, 'repos');

      const first = page.locator('#pulls article').first();
      assert.equal(await titleOf(first).textContent(), `Pull request ${name}: ${title}`);
      assert.match(await first.textContent(), /Approved by 4 bots/);
      assert.deepEqual(await first.getByRole('button').allTextContents(), ['Approve', 'Request changes', 'Complete']);
      const added = await linesWritten(page) - lines;
      assertWithin(added, 3000, 60_000);
      assert.equal(number(await first.locator('.add').textContent()), added, 'its added lines are the lines written');
    }

    await press(pull(page, 1338), 'Approve');
    assert.match(await pull(page, 1338).textContent(), /Approved by 5 bots/);
    await assertChangesAddLines(page, 1338);
    await assertCompletes(page, 1338, 'Rewrite it in Rust');
  });
}

const pull = (page, name) => page.locator('#pulls article').filter({ hasText: `Pull request ${name}:` });
const titleOf = (card) => card.locator('b');
const press = (card, name) => card.getByRole('button', { name, exact: true }).click();

async function assertChangesAddLines(page, name) {
  const added = async () => number(await pull(page, name).locator('.add').textContent());
  const before = { added: await added(), lines: await linesWritten(page) };
  await press(pull(page, name), 'Request changes');
  const more = await added() - before.added;
  assertWithin(more, 2000, 19_000);
  assert.equal(await linesWritten(page) - before.lines, more);
}

async function assertCompletes(page, name, title) {
  const me = (await page.locator('#who').textContent()).replace('You are: ', '');
  const commits = await commitsShown(page);
  const card = pull(page, name);
  await press(card, 'Complete');
  const text = await card.textContent();
  assert.match(text, /Completed/);
  assert.doesNotMatch(text, /Approved by \d+ bots/);
  assert.equal(await card.locator('button').count(), 0);
  assert.equal(await focusIsOn(titleOf(card)), true);
  assertFirstCommit(await commitsShown(page), commits, title, me);
  const [firstLine] = (await page.locator('#log').textContent()).split('\n');
  assert.equal(firstLine, `$ umber pipelines run --yolo   # run 6662, Pull request ${name}`);
}

async function giveToSlopilot(page, title) {
  await openService(page, 'boards');
  await page.locator('#boards').getByRole('button', { name: title, exact: true }).click();
  await page.locator('#item-slopilot').click();
}

// What every part above needs.

// The page shows a service a moment after the link to it is pressed, so this lasts until it is shown.
async function openService(page, id) {
  await page.locator(`nav a[href="#${id}"]`).click();
  await page.locator('#' + id).waitFor();
}

const focusIsOn = (locator) => locator.evaluate((element) => element === document.activeElement);

// Does the same as The human and then as whoever #who gives next.
async function asTwoPeople(page, check) {
  await check('The human');
  await page.locator('#who').click();
  const me = (await page.locator('#who').textContent()).replace('You are: ', '');
  assert.notEqual(me, 'The human');
  await check(me);
}

function assertWithin(value, least, most) {
  assert.ok(value >= least && value <= most, `${value} is from ${least} to ${most}`);
}
