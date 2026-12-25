// Spec 001, the portal's Boards (criteria 26 to 41): the four lanes, the ways to move an item, the
// filter, and the dialog in which an item is edited, discussed, deleted or given to Slopilot.
//
// How it goes about it. The board is read the way a visitor reads it, lane by lane and top to bottom,
// by board(). Most of what a visitor does here moves one item to the top of a lane, so the tests
// compare the whole board with the one before: withOnTop() says what it should have become, and an
// item that moved when it should not have is noticed as well. An item is always found by its name.
//
// What the page picks at random (points, assignees, kinds, the words around a title) is tried at both
// ends of the range, and in between where there are a few things to pick from.
//
// Not here: the story points that reach the chart (criterion 25, Overview), and what can be done with
// a pull request once Slopilot has opened it (criterion 47, Repos).

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, PORTAL } = require('./site.cjs');
const { LANES, statusLine } = require('./portal.cjs');

const BOARDS = PORTAL + '#boards';

// The board of a fresh page, by name.
const AT_FIRST = [
  ['Epic 1', 'Epic 2', 'Bug 404'],
  ['User Sloppy 88', 'Bug 311'],
  ['User Sloppy 73', 'Bug 295'],
  ['User Sloppy 12', 'Task 9'],
];

// Math.random from one end to the other. Six steps reach each of the six numbers of points.
const SPREAD = [0, 0.2, 0.4, 0.6, 0.8, 0.999];

// The lanes, and the ways to move an item between them.

test('criterion 26: four lanes with 3, 2, 2 and 2 items, whatever is picked for their points and assignees', async (t) => {
  for (const random of SPREAD) {
    const { page } = await visit(t, BOARDS, { random });
    assert.deepEqual(await page.locator('.lane h3').allTextContents(), LANES);
    const lanes = await board(page);
    assert.deepEqual(names(lanes), AT_FIRST);
    for (const item of lanes.flat()) {
      assert.equal(item.shown, true, item.name);
      assert.ok([1, 2, 3, 5, 8, 13].includes(item.points), `${item.name} has ${item.points} points`);
      assert.ok(['The human', 'Agent 1', 'Agent 2', 'Agent 3'].includes(item.who), `${item.name} is assigned to ${item.who}`);
      assert.equal(item.unit, item.points === 1 ? 'point' : 'points');
      assert.equal(item.draggable, true, item.name);
    }
  }
});

test("criterion 26: an item's title is a button, and every item outside the last lane has a Wave through button", async (t) => {
  const { page } = await visit(t, BOARDS);
  const lanes = await board(page);
  assert.equal(lanes[0][0].title, 'Rewrite it in Rust');
  assert.equal(lanes[3][1].title, 'Write the documentation. It describes another product');
  for (const [n, lane] of lanes.entries()) {
    for (const { name, title } of lane) {
      assert.equal(await itemNamed(page, name).getByRole('button', { name: title, exact: true }).count(), 1, name);
      assert.equal(await waveThrough(page, name).count(), n === LANES.length - 1 ? 0 : 1, name);
      assert.equal(await itemNamed(page, name).getByRole('button').count(), n === LANES.length - 1 ? 1 : 2, name);
    }
  }
});

test('criterion 27: Wave through moves an item lane by lane to the top of the last, and the focus stays on it', async (t) => {
  const { page } = await visit(t, BOARDS);
  const name = 'Epic 2';
  for (const lane of [1, 2, 3]) {
    await waveThrough(page, name).click();
    assert.deepEqual(names(await board(page)), withOnTop(AT_FIRST, lane, name));
    const last = lane === LANES.length - 1;
    assert.deepEqual(await focus(page), { item: name, on: last ? 'Rewrite it back' : 'Wave through: ' + name });
    await statusNames(page, name, LANES[lane]);
  }
  assert.equal(await waveThrough(page, name).count(), 0);
});

test('criterion 28: a generated item is on top of the first lane, of one of four kinds, numbered from 501', async (t) => {
  const { page, random } = await visit(t, BOARDS);
  let expected = AT_FIRST;
  const kinds = new Set();
  for (const [n, value] of SPREAD.entries()) {
    await random(value);
    await page.locator('#new-item').click();
    const lanes = await board(page);
    const item = lanes[0][0];
    const [, kind, number] = item.name.match(/^(Bug|User Sloppy|Task|Epic) (\d+)$/) ?? assert.fail(item.name);
    kinds.add(kind);
    assert.equal(Number(number), 501 + n);
    assert.notEqual(item.title, '');
    expected = withOnTop(expected, 0, item.name);
    assert.deepEqual(names(lanes), expected);
    await statusNames(page, item.name, `${item.points} ${item.unit}`);
  }
  assert.equal(kinds.size, 4, 'every kind is picked by some random number');
});

test('criterion 28: the numbers go on from the items that Slopilot generated', async (t) => {
  const { page, pass } = await visit(t, BOARDS);
  await page.locator('#new-item').click();
  await askSlopilot(page, pass, 'clean the board');
  await page.locator('#new-item').click();
  const numbers = names(await board(page))[0].slice(0, 4).map((name) => name.split(' ').at(-1));
  assert.deepEqual(numbers, ['504', '503', '502', '501']);
});

test('criterion 29: the filter hides the items whose name, title or assignee contain the text, in any case', async (t) => {
  const { page } = await visit(t, BOARDS, { random: 0.999 });
  await openItem(page, 'Task 9');
  await save(page, { who: 'Agent 1' });
  assert.equal((await itemOf(page, 'Task 9')).who, 'The human');

  const everyone = AT_FIRST.flat();
  const finds = {
    'epic 2': ['Epic 2'],
    '  epic 1 ': ['Epic 1'],
    BUG: ['Bug 404', 'Bug 311', 'Bug 295'],
    'DARK Mode': ['User Sloppy 73'],
    'the HUMAN': ['Task 9'],
    'agent 3': everyone.filter((name) => name !== 'Task 9'),
  };
  for (const [text, found] of Object.entries(finds)) {
    await page.locator('#board-filter').fill(text);
    assert.deepEqual(await shownNames(page), everyone.filter((name) => !found.includes(name)), text);
    assert.match(await page.locator('#filter-note').textContent(), new RegExp(`\\b${found.length}\\b`), text);
  }
});

test('criterion 29: a filter that matches nothing hides nothing and says so, and an empty one says nothing', async (t) => {
  const { page } = await visit(t, BOARDS);
  const filter = page.locator('#board-filter');
  const note = page.locator('#filter-note');
  await filter.fill('epic');
  assert.equal((await shownNames(page)).length, 7);
  const noteOfTwo = await note.textContent();
  await filter.fill('no such thing');
  assert.deepEqual(await shownNames(page), AT_FIRST.flat());
  assert.notEqual(await note.textContent(), '');
  assert.notEqual(await note.textContent(), noteOfTwo);
  await filter.fill('epic');
  await filter.fill('');
  assert.deepEqual(await shownNames(page), AT_FIRST.flat());
  assert.equal(await note.textContent(), '');
});

test('criterion 30: an item dropped on a lane lands on top of the one after it, and from the last on top of the first', async (t) => {
  const { page } = await visit(t, BOARDS);
  const name = 'Epic 2';
  for (const [dropped, landed] of [[0, 1], [1, 2], [2, 3], [3, 0]]) {
    await itemNamed(page, name).dragTo(page.locator('.lane').nth(dropped));
    assert.deepEqual(names(await board(page)), withOnTop(AT_FIRST, landed, name), 'dropped on ' + LANES[dropped]);
    await statusNames(page, LANES[dropped], LANES[landed]);
    assert.equal(await waveThrough(page, name).count(), landed === LANES.length - 1 ? 0 : 1);
  }
});

// The dialog: opening it, closing it, and saving what was changed.

test("criterion 31: an item's title opens a modal dialog with its name, title, lane, assignee and points", async (t) => {
  for (const random of [0, 0.999]) {
    const { page } = await visit(t, BOARDS, { random });
    const lanes = await board(page);
    for (const [n, name] of [[0, 'Epic 1'], [2, 'Bug 295']]) {
      const item = lanes[n].find((one) => one.name === name);
      await openItem(page, name);
      assert.equal(await page.locator('#item-dialog').evaluate((dialog) => dialog.matches('dialog[open]:modal')), true);
      assert.equal(await page.locator('#item-heading').textContent(), name);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'item-heading');
      assert.equal(await page.locator('#item-title').inputValue(), item.title);
      assert.equal(await page.locator('#item-lane').inputValue(), LANES[n]);
      assert.equal(await page.locator('#item-who').inputValue(), item.who);
      assert.equal(await page.locator('#item-points').inputValue(), String(item.points));
      await page.locator('#item-close').click();
    }
  }
});

test('criterion 31: an item has one comment, by a bot, and the same one when it is opened again', async (t) => {
  const { page, random } = await visit(t, BOARDS);
  await openItem(page, 'Epic 1');
  const first = await talk(page);
  assert.equal(first.length, 1);
  assert.equal(first[0].by, 'bot');
  assert.notEqual(first[0].text, '');
  await page.locator('#item-close').click();
  await random(0.999);
  await openItem(page, 'Epic 1');
  assert.deepEqual(await talk(page), first);
});

test("criterion 32: whatever closes the dialog, the focus goes back to the item's title", async (t) => {
  const { page } = await visit(t, BOARDS);
  // Saving another lane and giving the item to Slopilot both move the item, and the focus goes with it.
  const ways = {
    Close: () => page.locator('#item-close').click(),
    Escape: () => page.keyboard.press('Escape'),
    Save: () => save(page, { lane: 'Slopping' }),
    'Give it to Slopilot': () => page.locator('#item-slopilot').click(),
  };
  for (const [way, close] of Object.entries(ways)) {
    await openItem(page, 'Bug 404');
    await close();
    assert.equal(await dialogIsOpen(page), false, way);
    await focusArrives(itemNamed(page, 'Bug 404').getByRole('button', { name: 'Ticket not found', exact: true }), way);
  }
});

test('criterion 33: Save closes the dialog and shows the new values, and the status line names the item', async (t) => {
  const { page } = await visit(t, BOARDS);
  await openItem(page, 'Bug 404');
  await save(page, { title: 'Ticket found', lane: 'Slopping', who: 'Agent 2', points: 3 });
  assert.equal(await dialogIsOpen(page), false);
  const lanes = await board(page);
  assert.deepEqual(names(lanes), withOnTop(AT_FIRST, 2, 'Bug 404'));
  const saved = lanes[2][0];
  assert.ok(saved.title.includes('Ticket found'), saved.title);
  assert.equal(saved.who, 'The human');
  assert.equal(saved.points, 6);
  await statusNames(page, 'Bug 404');
});

test('criterion 33: with nothing changed the status line has a message that does not name the item', async (t) => {
  const { page } = await visit(t, BOARDS);
  await openItem(page, 'Bug 404');
  await save(page, { points: 3 });
  await statusNames(page, 'Bug 404');
  const before = await board(page);
  // Asking for what the item has already is no change either, though asking for The human often is.
  const same = { title: 'Ticket not found', lane: 'To Slop', who: 'The human', points: 6 };
  for (const values of [{}, same]) {
    await openItem(page, 'Bug 404');
    await save(page, values);
    assert.equal(await dialogIsOpen(page), false);
    assert.deepEqual(await board(page), before);
    assert.notEqual(await statusLine(page), '');
    assert.ok(!(await statusLine(page)).includes('Bug 404'), await statusLine(page));
  }
});

test('criterion 34: a changed title is saved with words before or after it, never as typed', async (t) => {
  const { page, random } = await visit(t, BOARDS);
  const longest = 'y'.repeat(Number(await page.locator('#item-title').getAttribute('maxlength')));
  assert.notEqual(longest, '');
  for (const value of SPREAD) {
    await random(value);
    for (const typed of ['Ticket found', longest]) {
      await openItem(page, 'Bug 404');
      await save(page, { title: typed === longest ? typed : `  ${typed} ` });
      const { title } = await itemOf(page, 'Bug 404');
      assert.ok(title.startsWith(typed) || title.endsWith(typed), title);
      assert.notEqual(title, typed);
      assert.ok(title.length <= 160, `${title.length} characters`);
    }
  }
});

test("criterion 34: a title of spaces only is saved as a text of the page's own", async (t) => {
  const { page } = await visit(t, BOARDS);
  await openItem(page, 'Bug 404');
  await save(page, { title: '   ' });
  assert.equal(await dialogIsOpen(page), false);
  const { title } = await itemOf(page, 'Bug 404');
  assert.notEqual(title.trim(), '');
  assert.ok(!title.includes('Ticket not found'), title);
});

// The title field takes too few characters for the cut to show. Slopilot's does not: a message that is
// no order becomes the title of an Epic, improved in the same way (criterion 71).
test('criterion 34: an improved title is cut to 160 characters', async (t) => {
  const { page, pass, random } = await visit(t, BOARDS);
  for (const value of SPREAD) {
    await random(value);
    await askSlopilot(page, pass, 'y'.repeat(200));
    const [[{ name, title }]] = await board(page);
    assert.match(name, /^Epic 50\d$/);
    assert.equal(title.length, 160);
  }
});

test('criterion 35: asking for The human gives Agent 3, and asking for anyone else gives The human', async (t) => {
  // 0.3 assigns every item of a fresh page to Agent 1, so that asking for The human is a change.
  const { page } = await visit(t, BOARDS, { random: 0.3 });
  assert.equal((await itemOf(page, 'Bug 311')).who, 'Agent 1');
  const requests = [
    ['Epic 1', 'Agent 2', 'The human'],
    ['Epic 2', 'Agent 3', 'The human'],
    ['Bug 404', 'Slopilot', 'The human'],
    ['Bug 311', 'The human', 'Agent 3'],
    ['Bug 311', 'Agent 1', 'The human'],
    ['Bug 311', 'Agent 2', 'The human'],
  ];
  for (const [name, asked, given] of requests) {
    await openItem(page, name);
    await save(page, { who: asked });
    assert.equal((await itemOf(page, name)).who, given, `${name}: asked for ${asked}`);
    await statusNames(page, name);
  }
});

test('criterion 36: asking for N points gives N times 1.6, rounded up, plus 1', async (t) => {
  const { page } = await visit(t, BOARDS);
  for (const [asked, given] of [[5, 9], [10, 17], [0, 1], [2, 5], [100, 161]]) {
    await openItem(page, 'Epic 1');
    await save(page, { points: asked });
    const { points, unit } = await itemOf(page, 'Epic 1');
    assert.equal(points, given, `asked for ${asked}`);
    assert.equal(unit, given === 1 ? 'point' : 'points');
  }
});

test('criterion 37: asking for a lane puts the item on top of the one after it, and for the last on top of the first', async (t) => {
  const { page } = await visit(t, BOARDS);
  const name = 'Epic 2';
  // Each request names another lane than the one the item is in: only that is a change.
  for (const [asked, landed] of [[1, 2], [0, 1], [2, 3], [1, 2], [3, 0]]) {
    await openItem(page, name);
    await save(page, { lane: LANES[asked] });
    assert.deepEqual(names(await board(page)), withOnTop(AT_FIRST, landed, name), 'asked for ' + LANES[asked]);
    await statusNames(page, name);
  }
});

// What else the dialog does: the discussion, deleting, and Slopilot.

test("criterion 38: a comment adds the visitor's line and one answer by a bot, and empties the field", async (t) => {
  for (const random of [0, 0.999]) {
    const { page } = await visit(t, BOARDS, { random });
    await openItem(page, 'Epic 1');
    const [first] = await talk(page);
    await comment(page, 'Is this done?');
    const lines = await talk(page);
    assert.deepEqual(lines[0], first);
    assert.deepEqual(lines.map((line) => line.by), ['bot', 'you', 'bot']);
    assert.ok(lines[1].text.startsWith('The human'), lines[1].text);
    assert.ok(lines[1].text.includes('Is this done?'), lines[1].text);
    assert.notEqual(lines[2].text, '');
    assert.equal(await page.locator('#talk-text').inputValue(), '');
  }
});

test('criterion 38: a comment starts with who the visitor has become', async (t) => {
  const { page } = await visit(t, BOARDS, { random: 0.999 });
  await page.locator('#who').click();
  const me = (await page.locator('#who').textContent()).replace('You are: ', '');
  assert.notEqual(me, 'The human');
  await openItem(page, 'Epic 1');
  await comment(page, 'Is this done?');
  const [, mine] = await talk(page);
  assert.ok(mine.text.startsWith(me), mine.text);
});

test('criterion 38: a comment of spaces only adds nothing', async (t) => {
  const { page } = await visit(t, BOARDS);
  await openItem(page, 'Epic 1');
  const before = await talk(page);
  await comment(page, '   ');
  assert.deepEqual(await talk(page), before);
});

test('criterion 39: deleting an item leaves two copies of it on top of the first lane', async (t) => {
  for (const random of [0, 0.999]) {
    const { page } = await visit(t, BOARDS, { random });
    const { title, points, who } = await itemOf(page, 'Bug 311');
    await openItem(page, 'Bug 311');
    await page.locator('#item-delete').click();
    assert.equal(await dialogIsOpen(page), false);
    const lanes = await board(page);
    assert.deepEqual(names(lanes), [['Bug 311.2', 'Bug 311.1', ...AT_FIRST[0]], ['User Sloppy 88'], AT_FIRST[2], AT_FIRST[3]]);
    const [second, first] = lanes[0];
    assert.deepEqual([second.title, second.points, second.who], ['Copy of the copy of ' + title, points, who]);
    assert.deepEqual([first.title, first.points, first.who], ['Copy of ' + title, points, who]);
    await focusArrives(page.locator('#new-item'), 'Delete');
  }
});

test('criterion 39: the titles of the copies are cut to 160 characters', async (t) => {
  const { page, pass } = await visit(t, BOARDS);
  await askSlopilot(page, pass, 'y'.repeat(200));
  const { title } = await itemOf(page, 'Epic 501');
  assert.equal(title.length, 160);
  await openItem(page, 'Epic 501');
  await page.locator('#item-delete').click();
  for (const [name, start] of [['Epic 501.2', 'Copy of the copy of '], ['Epic 501.1', 'Copy of ']]) {
    assert.equal((await itemOf(page, name)).title, (start + title).slice(0, 160));
  }
});

test('criterion 40: an item deleted with more than 40 left is gone for good, and with 40 left it is not', async (t) => {
  const { page } = await visit(t, BOARDS);
  const count = async () => (await board(page)).flat().length;
  await page.locator('#new-item').click({ clickCount: 41 - AT_FIRST.flat().length });
  assert.equal(await count(), 41);
  await openItem(page, 'Task 9');
  await page.locator('#item-delete').click();
  assert.equal(await count(), 42, '40 left, and two copies');
  await openItem(page, 'Bug 311');
  await page.locator('#item-delete').click();
  assert.equal(await count(), 41, '41 left, and no copies');
  assert.ok(!names(await board(page)).flat().some((name) => name.startsWith('Bug 311')));
  assert.equal(await dialogIsOpen(page), false);
});

test('criterion 41: Slopilot takes an item, and 2.5 seconds later has a pull request for it and is done', async (t) => {
  for (const random of [0, 0.999]) {
    const { page, pass } = await visit(t, BOARDS, { random });
    const name = 'Bug 404';
    const started = withOnTop(AT_FIRST, 1, name);
    await openItem(page, name);
    await page.locator('#item-slopilot').click();
    assert.equal(await dialogIsOpen(page), false);
    assert.deepEqual(names(await board(page)), started);
    assert.equal((await itemOf(page, name)).who, 'Slopilot');

    await pass(2_400);
    assert.deepEqual(names(await board(page)), started);
    assert.equal(await pulls(page).count(), 1);
    assert.equal(await itemNamed(page, name).getByRole('link').count(), 0);

    await pass(100);
    assert.deepEqual(names(await board(page)), withOnTop(AT_FIRST, 3, name));
    assert.equal((await itemOf(page, name)).who, 'Slopilot');
    const link = itemNamed(page, name).getByRole('link');
    assert.match(await link.textContent(), /^Pull request \d+$/);
    assert.equal(await link.getAttribute('href'), '#repos');
    const pullRequest = await link.textContent();
    await link.click();
    await page.locator('#repos').waitFor();
    assert.equal(await pulls(page).count(), 2);
    const opened = await pulls(page).first().textContent();
    assert.ok(opened.includes(pullRequest), opened);
    assert.ok(opened.includes('Ticket not found'), opened);
  }
});

test('criterion 41: no pull request is made for an item that was deleted in the meantime', async (t) => {
  const { page, pass } = await visit(t, BOARDS);
  await openItem(page, 'Bug 404');
  await page.locator('#item-slopilot').click();
  await pass(1_000);
  await openItem(page, 'Bug 404');
  await page.locator('#item-delete').click();
  const before = await board(page);
  await pass(5_000);
  assert.equal(await pulls(page).count(), 1);
  assert.deepEqual(await board(page), before);
  assert.equal(await page.locator('.lane').getByRole('link').count(), 0);
});

// Reading the board.

// Every lane as a list of its items, top to bottom, each as the visitor sees it.
function board(page) {
  return page.locator('.lane').evaluateAll((lanes) => lanes.map((lane) => [...lane.querySelectorAll('li')].map((item) => {
    const [name, detail] = [...item.querySelectorAll('small')].map((small) => small.textContent);
    const [, points, unit, who] = detail.match(/^(\d+) (points?) · (.+)$/) ?? [];
    return {
      name, title: item.querySelector('button').textContent, points: Number(points), unit, who,
      draggable: item.draggable, shown: item.checkVisibility(),
    };
  })));
}
const names = (lanes) => lanes.map((lane) => lane.map((item) => item.name));
const shownNames = async (page) => (await board(page)).flat().filter((item) => item.shown).map((item) => item.name);
const itemOf = async (page, name) => (await board(page)).flat().find((item) => item.name === name);

// The names of a board after `name` was put on top of a lane, wherever it was before.
function withOnTop(lanes, lane, name) {
  return lanes.map((list, n) => [...(n === lane ? [name] : []), ...list.filter((other) => other !== name)]);
}

const itemNamed = (page, name) => page.locator('.lane li').filter({ has: page.getByText(name, { exact: true }) });
const waveThrough = (page, name) => itemNamed(page, name).getByRole('button', { name: 'Wave through: ' + name, exact: true });
const pulls = (page) => page.locator('#pulls > *');

// Which item the focus is in, and on which of its buttons.
function focus(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    return { item: el.closest('.lane li')?.querySelector('small').textContent, on: el.getAttribute('aria-label') ?? el.textContent };
  });
}

// A browser tells the page that a dialog has closed a moment after it did, and only then can the page
// move the focus. So this waits until the focus is there, and fails when it does not come.
async function focusArrives(control, way) {
  const focused = control.and(control.page().locator(':focus'));
  await focused.waitFor({ timeout: 5_000 }).catch(() => assert.fail(`${way}: the focus did not go where it should`));
}

async function statusNames(page, ...wanted) {
  const line = await statusLine(page);
  for (const name of wanted) assert.ok(line.includes(name), `"${line}" names ${name}`);
}

// Using the dialog.

async function openItem(page, name) {
  const { title } = await itemOf(page, name);
  await itemNamed(page, name).getByRole('button', { name: title, exact: true }).click();
  assert.equal(await dialogIsOpen(page), true);
}
const dialogIsOpen = (page) => page.locator('#item-dialog').isVisible();

// Presses Save, after changing only what is given.
async function save(page, { title, lane, who, points }) {
  if (title !== undefined) await page.locator('#item-title').fill(title);
  if (lane !== undefined) await page.locator('#item-lane').selectOption(lane);
  if (who !== undefined) await page.locator('#item-who').selectOption(who);
  if (points !== undefined) await page.locator('#item-points').fill(String(points));
  await page.locator('#item-form').getByRole('button', { name: 'Save' }).click();
}

function talk(page) {
  return page.locator('#item-talk > *').evaluateAll((lines) => lines.map((line) => ({ by: line.className, text: line.textContent })));
}
async function comment(page, text) {
  await page.locator('#talk-text').fill(text);
  await page.locator('#talk-text').press('Enter');
}

// Sends Slopilot a message from its own panel, and closes the panel again.
async function askSlopilot(page, pass, message) {
  await page.locator('#slopilot-open').click();
  await page.locator('#ask-text').fill(message);
  await page.locator('#ask-text').press('Enter');
  await pass(2_000);
  await page.locator('#slopilot-close').click();
}
