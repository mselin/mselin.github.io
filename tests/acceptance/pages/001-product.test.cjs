// Spec 001, the product page (criteria 11 to 14): the estimate of the bill, the questions that load
// one at a time, and the chat with Sales.
//
// The estimate is the part with numbers. Its sliders are moved with the keyboard, as a visitor could,
// and the bill is read as numbers and sentences: the first three amounts in it are the price of the
// people, of the agents and of the storage, and its last sentence depends on the size of the team. The
// other words of the page are not checked, only that there are some.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, PRODUCT } = require('./site.cjs');

test('criterion 11: with JavaScript the three tools are shown', async (t) => {
  const { page } = await visit(t, PRODUCT);
  for (const id of ['estimate', 'more-tools', 'sales']) assert.equal(await page.locator('#' + id).isVisible(), true, id);
});

// The estimate.

const SIZES = ['2 GiB', '10 GiB', '100 GiB', '1,000 GiB', '1.79769313486232E+308 GiB'];
const STORAGE_COSTS = ['€0.00', '€16.00', '€106.00', '€556.00', '€4.49423283715579E+307'];

// The table of criterion 12. The storage is a step of its slider, counted from 0.
const BILLS = [
  { people: 1, step: 0, costs: ['€0.00', '€2,557.44', '€0.00'], agents: '384' },
  { people: 6, step: 1, costs: ['€6.66', '€15,344.64', '€16.00'], agents: '2,304' },
  { people: 30, step: 2, costs: ['€166.50', '€76,723.20', '€106.00'], agents: '11,520' },
  { people: 31, step: 2, costs: ['€173.16', '€79,280.64', '€106.00'], agents: '11,904' },
  { people: 50, step: 3, costs: ['€299.70', '€127,872.00', '€556.00'], agents: '19,200' },
];

test('criterion 12: on load the bill is for 4 people and 2 GiB', async (t) => {
  const { page } = await visit(t, PRODUCT);
  await checkBill(page, { people: 4, step: 0, costs: ['€0.00', '€10,229.76', '€0.00'], agents: '1,536' });
});

for (const row of BILLS) {
  test(`criterion 12: the bill for ${whose(row.people).slice(0, -1)} and ${SIZES[row.step]}`, async (t) => {
    const { page } = await visit(t, PRODUCT);
    await slide(page, '#people', row.people - 1);
    await slide(page, '#storage', row.step);
    await checkBill(page, row);
  });
}

test('criterion 12: the storage has five steps, each with its size and its price', async (t) => {
  const { page } = await visit(t, PRODUCT);
  for (const step of SIZES.keys()) {
    await slide(page, '#storage', step);
    await checkBill(page, { people: 4, step, costs: ['€0.00', '€10,229.76', STORAGE_COSTS[step]], agents: '1,536' });
  }
  await page.locator('#storage').press('ArrowRight');
  assert.equal(await page.locator('#storage-out').textContent(), SIZES.at(-1), 'there is no sixth step');
});

test('criterion 12: from 1 to 50 people, each one after the fifth costs €6.66, and more than 30 get another last sentence', async (t) => {
  const { page } = await visit(t, PRODUCT);
  const small = new Set();
  const large = new Set();
  await slide(page, '#people', 0);
  for (let people = 1; people <= 50; people += 1) {
    const { text, amounts, last } = await readBill(page);
    assert.ok(text.startsWith(whose(people)), text);
    assert.equal(amounts[0], '€' + (Math.max(0, people - 5) * 6.66).toFixed(2), `${people} people`);
    (people > 30 ? large : small).add(last);
    await page.locator('#people').press('ArrowRight');
  }
  assert.equal(await page.locator('#people-out').textContent(), '50', 'there is no room for one more');
  assert.equal(small.size, 1, 'one sentence for up to 30 people');
  assert.equal(large.size, 1, 'one sentence for more than 30');
  assert.notDeepEqual(small, large);
});

test('criterion 12: the last sentence does not depend on the storage', async (t) => {
  const { page } = await visit(t, PRODUCT);
  const sentences = [];
  for (const people of [30, 31]) {
    await slide(page, '#people', people - 1);
    const found = new Set();
    for (const step of SIZES.keys()) {
      await slide(page, '#storage', step);
      found.add((await readBill(page)).last);
    }
    assert.equal(found.size, 1, `${people} people`);
    sentences.push(...found);
  }
  assert.notEqual(sentences[0], sentences[1]);
});

// Puts a slider a number of steps from its lowest end.
async function slide(page, slider, steps) {
  await page.locator(slider).press('Home');
  for (let i = 0; i < steps; i += 1) await page.locator(slider).press('ArrowRight');
}

async function checkBill(page, { people, step, costs, agents }) {
  const { text, amounts } = await readBill(page);
  assert.equal(await page.locator('#people-out').textContent(), String(people));
  assert.equal(await page.locator('#storage-out').textContent(), SIZES[step]);
  assert.equal(await page.locator('#storage').getAttribute('aria-valuetext'), SIZES[step]);
  assert.ok(text.startsWith(`${whose(people)} ${costs[0]}`), text);
  assert.deepEqual(amounts.slice(0, 3), costs, text);
  assert.ok(text.split(/[^\d,.€]+/).includes(agents), `${agents} agents: ${text}`);
}

function whose(people) {
  return people === 1 ? '1 person:' : `${people} people:`;
}

// The bill as a visitor reads it: the whole text, the amounts of money in it, and its last sentence.
async function readBill(page) {
  const text = await page.locator('#bill').textContent();
  return {
    text,
    amounts: text.match(/€\d[\d,]*(\.\d+)?(E\+\d+)?/g) ?? [],
    last: text.split(/(?<=[.!?])\s+/).at(-1),
  };
}

// More questions.

test('criterion 13: each press adds one question with its answer after the others, four in all', async (t) => {
  const { page } = await visit(t, PRODUCT);
  const boxes = page.locator('#answers > *');
  let before = await boxes.allTextContents();
  for (let press = 1; press <= 4; press += 1) {
    assert.equal(await page.locator('#more-tools').isVisible(), true, `there is a press ${press}`);
    assert.equal(await page.locator('#more-note').textContent(), '', 'the note is empty until the fourth');
    await page.locator('#more').click();
    const now = await boxes.allTextContents();
    assert.equal(now.length, before.length + 1);
    assert.deepEqual(now.slice(0, -1), before, 'the others stay as they were');
    assert.ok(!before.includes(now.at(-1)), 'the question is a new one');
    before = now;

    const added = page.locator('#answers > details:last-child');
    assert.match(await added.locator('> summary').textContent(), /\S/);
    assert.match(await added.locator('> p').textContent(), /\S/);
  }
  assert.equal(await page.locator('#more-tools').isHidden(), true, 'there is no fifth');
});

test('criterion 13: after the fourth question the focus is on it, and a note says something', async (t) => {
  const { page } = await visit(t, PRODUCT);
  for (let press = 1; press <= 4; press += 1) await page.locator('#more').click();
  assert.equal(await hasFocus(page.locator('#answers > details:last-child > summary')), true);
  assert.equal(await page.locator('#more-note').isVisible(), true);
  assert.match(await page.locator('#more-note').textContent(), /\S/);
});

// Sales.

test('criterion 14: yes gives place 4 in the queue, and 3 more on each press after it', async (t) => {
  const { page } = await visit(t, PRODUCT);
  for (const place of ['4', '7', '10', '13']) {
    await page.locator('#sales-yes').click();
    assert.deepEqual((await sales(page)).match(/\d+/g), [place]);
  }
});

test('criterion 14: a no in between does not move the queue', async (t) => {
  const { page } = await visit(t, PRODUCT);
  await page.locator('#sales-yes').click();
  await page.locator('#sales-no').click();
  await page.locator('#sales-yes').click();
  assert.deepEqual((await sales(page)).match(/\d+/g), ['7']);
});

test('criterion 14: each no gets a new text, and the third ends the chat', async (t) => {
  const { page } = await visit(t, PRODUCT);
  const said = [await sales(page)];
  for (let press = 1; press <= 3; press += 1) {
    assert.equal(await page.locator('#sales-tools').isVisible(), true, `there is a press ${press}`);
    await page.locator('#sales-no').click();
    const now = await sales(page);
    assert.match(now, /\S/);
    assert.ok(!said.includes(now), `a new text: ${now}`);
    said.push(now);
  }
  assert.equal(await page.locator('#sales-tools').isHidden(), true);
  assert.equal(await hasFocus(page.locator('#sales-says')), true);
});

function sales(page) {
  return page.locator('#sales-says').textContent();
}

function hasFocus(locator) {
  return locator.evaluate((element) => element === document.activeElement);
}
