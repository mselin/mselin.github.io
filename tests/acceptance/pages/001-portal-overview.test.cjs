// Spec 001, the portal's Overview (criteria 20 to 25): two numbers, and a burndown chart that is drawn from
// the table under it.
//
// How it goes about it. The chart is read the way a visitor can: the sentence a screen reader gets
// (aria-label), the words written on it, and the line of text that follows the pointer, which gives the
// numbers of every day. The days are found by the "Day 1" to "Day 10" written under the chart, not by how the
// lines are drawn. The numbers are compared with the table as the page has it, so the two cannot drift apart.
//
// Not here: the board's own behaviour. The tests of criterion 25 generate and edit an item only to see the
// points arrive in the chart.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, PORTAL } = require('./site.cjs');
const { statusLine } = require('./portal.cjs');

const DAYS = 10;

test('criterion 20: the lines start at 48,211 and the coverage at 104%', async (t) => {
  const { page } = await visit(t, PORTAL);
  assert.equal(await page.locator('#stat-lines').textContent(), '48,211');
  assert.equal(await page.locator('#stat-coverage').textContent(), '104%');
});

test('criterion 21: the chart is an image that gives the first and the last number of both columns', async (t) => {
  const { page } = await visit(t, PORTAL);
  assert.equal(await page.locator('#burn-chart svg').count(), 1);
  assert.equal(await chart(page).getAttribute('role'), 'img');
  assert.deepEqual(await chartSays(page), { planned: [40, 0], left: [40, 113] });
  await assertChartMatchesTable(page);
});

test('criterion 21: the last point of each line is labelled', async (t) => {
  const { page } = await visit(t, PORTAL);
  assert.deepEqual(await lineLabels(page), ['Left', 'Planned']);
  const end = await dayPosition(page, DAYS);
  const left = await label(page, 'Left').boundingBox();
  const planned = await label(page, 'Planned').boundingBox();
  assert.ok(left.x > end.x && planned.x > end.x, 'the labels are beyond the last day');
  assert.ok(left.y < planned.y, 'the label of 113 is above the label of 0');
});

test('criterion 21: every third day is labelled under the chart, evenly spaced from the first to the last', async (t) => {
  const { page } = await visit(t, PORTAL);
  const words = await chart(page).locator('text').filter({ hasText: /Day/ }).evaluateAll((labels) => labels.map((el) => {
    const { left, right, top } = el.getBoundingClientRect();
    return { text: el.textContent, middle: (left + right) / 2, top };
  }));
  words.sort((a, b) => a.middle - b.middle);
  assert.deepEqual(words.map((word) => word.text), ['Day 1', 'Day 4', 'Day 7', 'Day 10'], 'from left to right');
  const gaps = words.slice(1).map((word, n) => word.middle - words[n].middle);
  for (const gap of gaps) assert.ok(Math.abs(gap - gaps[0]) < 1, `evenly spaced, to a pixel: ${gaps}`);
  const { y, height } = await chart(page).boundingBox();
  for (const { text, top } of words) assert.ok(top > y + height * 0.8, `${text} is at the bottom`);
});

test('criterion 22: at the left edge of the chart the line of text is about day 1, and leaving hides it', async (t) => {
  const { page } = await visit(t, PORTAL);
  assert.equal(await tip(page).isHidden(), true, 'before the pointer is there');
  const box = await chart(page).boundingBox();
  await page.mouse.move(box.x + 1, box.y + box.height / 2);
  assert.equal(await tip(page).isVisible(), true);
  assert.equal(await tip(page).textContent(), 'Day 1: 40 left, 40 planned');
  await page.mouse.move(box.x + box.width / 2, box.y - 40);
  assert.equal(await tip(page).isHidden(), true, 'after the pointer has left');
});

test('criterion 22: at the right edge of the chart it is about the last day', async (t) => {
  const { page } = await visit(t, PORTAL);
  const box = await chart(page).boundingBox();
  await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2);
  assert.equal(await tip(page).textContent(), 'Day 10: 113 left, 0 planned');
});

test('criterion 22: in between it is about the nearest day, with the numbers of the table', async (t) => {
  const { page } = await visit(t, PORTAL);
  const rows = await table(page);
  assert.equal(rows.length, DAYS);
  // On the day itself, and a little less than half way to the days beside it. Before the first day and after
  // the last there is no day beside it.
  for (const { day, left, planned } of rows) {
    for (const at of [day - 0.4, day, day + 0.4].filter((n) => n >= 1 && n <= DAYS)) {
      await pointAt(page, at);
      assert.equal(await tip(page).textContent(), `Day ${day}: ${left} left, ${planned} planned`, `the pointer at ${at}`);
    }
  }
});

test('criterion 23: Fix the chart sets every Planned to its Left, in the table and in the chart', async (t) => {
  const { page } = await visit(t, PORTAL);
  const before = await table(page);
  const note = await page.locator('#burn-note').textContent();
  assert.equal(await statusLine(page), '');
  await page.click('#replan');

  assert.deepEqual(await table(page), before.map(({ day, left }) => ({ day, planned: left, left })));
  assert.deepEqual(await chartSays(page), { planned: [40, 113], left: [40, 113] });
  assert.deepEqual(await lineLabels(page), ['Both']);
  for (const { day, left } of before) {
    await pointAt(page, day);
    assert.equal(await tip(page).textContent(), `Day ${day}: ${left} left, ${left} planned`);
  }

  const newNote = await page.locator('#burn-note').textContent();
  assert.notEqual(newNote, note);
  assert.notEqual(newNote.trim(), '');
  assert.notEqual(await statusLine(page), '');
});

for (const width of [1280, 700]) {
  test(`criterion 24: in a window of ${width} the chart is drawn as wide as its box`, async (t) => {
    const { page } = await visit(t, PORTAL, { width });
    const box = await boxWidth(page);
    assert.ok(box > 260, 'there is room for more than the least');
    assert.equal(await chartWidth(page), box);
    assert.equal(Math.round((await chart(page).boundingBox()).width), box);
  });
}

test('criterion 24: in a very narrow window the chart is drawn 260 wide', async (t) => {
  const { page } = await visit(t, PORTAL, { width: 240 });
  assert.ok(await boxWidth(page) < 260, 'the box is narrower than that');
  assert.equal(await chartWidth(page), 260);
});

test('criterion 24: the chart is drawn again when the window changes size', async (t) => {
  const { page } = await visit(t, PORTAL);
  for (const width of [700, 1100, 240]) {
    const before = await chartWidth(page);
    await page.setViewportSize({ width, height: 800 });
    await chartFits(page, before);
    await assertChartMatchesTable(page);
  }
});

test('criterion 24: a window that changed size on another service has a chart that fits when Overview is shown', async (t) => {
  const { page } = await visit(t, PORTAL);
  const before = await chartWidth(page);
  await open(page, 'boards');
  await page.setViewportSize({ width: 700, height: 800 });
  await open(page, 'overview');
  await chartFits(page, before);
});

for (const random of [0, 0.999]) {
  test(`criterion 25: the points of generated items go to the last day's Left (random ${random})`, async (t) => {
    const { page } = await visit(t, PORTAL, { random });
    const before = await table(page);
    await open(page, 'boards');
    const first = await generateItem(page);
    await open(page, 'overview');
    await assertPointsAdded(page, before, first);
    // They add up, over more than one item and more than one look at the chart.
    await open(page, 'boards');
    const more = await generateItem(page) + await generateItem(page);
    await open(page, 'overview');
    await assertPointsAdded(page, before, first + more);
  });

  test(`criterion 25: the new points of an edited item go in full to the last day's Left (random ${random})`, async (t) => {
    const { page } = await visit(t, PORTAL, { random });
    const before = await table(page);
    await open(page, 'boards');
    const points = await askForPoints(page, 5);
    assert.equal(points, 9, 'criterion 36: 5 × 1.6, rounded up, plus 1');
    await open(page, 'overview');
    await assertPointsAdded(page, before, points);
  });
}

test('criterion 25: generated and edited points add up', async (t) => {
  const { page } = await visit(t, PORTAL);
  const before = await table(page);
  await open(page, 'boards');
  const generated = await generateItem(page);
  const edited = await askForPoints(page, 20);
  await open(page, 'overview');
  await assertPointsAdded(page, before, generated + edited);
});

// The chart and what is written on it.
const chart = (page) => page.locator('#burn-chart svg');
const tip = (page) => page.locator('#burn-chart .tip');
const label = (page, text) => chart(page).locator('text').filter({ hasText: new RegExp(`^${text}$`) });

async function lineLabels(page) {
  const words = await chart(page).locator('text').allTextContents();
  return words.filter((word) => /^(Left|Planned|Both)$/.test(word)).sort();
}

// The numbers in the chart's aria-label: for each column the first and the last.
async function chartSays(page) {
  const sentence = await chart(page).getAttribute('aria-label');
  const ends = (column) => {
    const found = sentence.match(new RegExp(`${column}\\D+(\\d+)\\D+(\\d+)`));
    assert.ok(found, `two numbers for ${column} in "${sentence}"`);
    return [Number(found[1]), Number(found[2])];
  };
  return { planned: ends('Planned'), left: ends('Left') };
}

// The rows of the table, which can be read while it is closed.
function table(page) {
  return page.locator('#burn-table tbody tr').evaluateAll((rows) => rows.map((row) => {
    const [day, planned, left] = [...row.cells].map((cell) => Number(cell.textContent));
    return { day, planned, left };
  }));
}

async function assertChartMatchesTable(page) {
  const rows = await table(page);
  const [first, last] = [rows[0], rows.at(-1)];
  assert.deepEqual(await chartSays(page), { planned: [first.planned, last.planned], left: [first.left, last.left] });
}

// Where a day is on the screen: the middle of its name under the chart, at half the chart's height. Not
// every day has its name there, but the first and the last do and the others are spread evenly between them.
// `day` can be a fraction: 1.4 is on the way from day 1 to day 2.
async function dayPosition(page, day) {
  const middle = async (n) => {
    const box = await label(page, `Day ${n}`).boundingBox();
    return box.x + box.width / 2;
  };
  const [first, last] = [await middle(1), await middle(DAYS)];
  const box = await chart(page).boundingBox();
  return { x: first + (last - first) * (day - 1) / (DAYS - 1), y: box.y + box.height / 2 };
}

async function pointAt(page, day) {
  const { x, y } = await dayPosition(page, day);
  await page.mouse.move(x, y);
}

// The width the chart is drawn for is the third number of its viewBox.
async function chartWidth(page) {
  return Number((await chart(page).getAttribute('viewBox')).split(' ')[2]);
}
const boxWidth = (page) => page.locator('#burn-chart').evaluate((box) => box.clientWidth);

// Waits for a chart that is not as wide as it was, then checks that it is as wide as it should be.
async function chartFits(page, before) {
  await page.waitForFunction((old) => document.querySelector('#burn-chart svg').viewBox.baseVal.width !== old, before, { timeout: 5_000 });
  assert.equal(await chartWidth(page), Math.max(260, await boxWidth(page)));
}

// Goes to a service by its link in the menu.
async function open(page, id) {
  await page.click(`nav[aria-label="Umber services"] a[href="#${id}"]`);
  await page.locator('#' + id).waitFor({ state: 'visible' });
}

// Presses the button on the board, and gives the points of the item that appears at the top of the first lane.
async function generateItem(page) {
  const items = page.locator('.lane').first().locator('.item');
  const before = await items.count();
  await page.click('#new-item');
  assert.equal(await items.count(), before + 1);
  return pointsOf(items.first());
}

// Asks for other points in the dialog of the item at the top of the second lane, and gives what it got.
async function askForPoints(page, points) {
  const item = page.locator('.lane').nth(1).locator('.item').first();
  await item.locator('button').first().click();
  assert.notEqual(await page.locator('#item-points').inputValue(), String(points), 'the item has other points');
  await page.fill('#item-points', String(points));
  await page.click('#item-form button[type="submit"]');
  await page.locator('#item-dialog').waitFor({ state: 'hidden' });
  return pointsOf(item);
}

async function pointsOf(item) {
  return Number((await item.textContent()).match(/(\d+) points? ·/)[1]);
}

// The table is as it was but for the last day's Left, and the chart shows the same.
async function assertPointsAdded(page, before, points) {
  const expected = before.map((row) => ({ ...row }));
  expected.at(-1).left += points;
  assert.deepEqual(await table(page), expected);
  await assertChartMatchesTable(page);
  await pointAt(page, DAYS);
  assert.equal(await tip(page).textContent(), `Day ${DAYS}: ${113 + points} left, 0 planned`);
}
