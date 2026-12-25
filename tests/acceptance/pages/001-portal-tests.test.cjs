// Spec 001, the portal's Test Plans (criteria 57 to 59).
//
// The service is a table of tests and three buttons: run them, fix them, generate one more. A test here
// reads the whole table at once, presses a button, and compares it with the table afterwards. A run is
// watched one test at a time, by moving the page's clock to just before and just after each 300 ms.
//
// What a test turns out to be is picked at random, so the tests that depend on it are repeated with
// Math.random at both ends and in the middle. The generated names and the wording of #test-note are not
// pinned, only the names and numbers the criteria ask for.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, PORTAL } = require('./site.cjs');
const { linesWritten, coverage } = require('./portal.cjs');

const RESULTS = ['Passed', 'Flaky', 'Failed'];
const PICKS = [0, 0.5, 0.999];

for (const random of PICKS) {
  test(`criterion 57: the tests run one after the other, 300 ms each (random ${random})`, async (t) => {
    const { page, pass } = await visitTests(t, random);
    const before = await rows(page);
    assert.equal(before.length, 5);

    await page.click('#test-run');
    for (let turn = 0; turn < before.length; turn++) {
      await assertRunning(page, before, turn);
      await pass(299);
      await assertRunning(page, before, turn);
      await pass(1);
      const { result } = (await rows(page))[turn];
      assert.ok(RESULTS.includes(result), `test ${turn + 1} reads ${result}`);
    }

    assert.deepEqual((await rows(page)).map((row) => row.name), before.map((row) => row.name));
    assert.equal(await page.locator('#test-run').isEnabled(), true);
    const covered = await coverage(page);
    assert.ok(covered >= 104 + 2 && covered <= 104 + 9, `coverage is ${covered}%`);
    const note = await noteText(page);
    assert.match(note, /\b5\b/);
    assert.match(note, new RegExp(`\\b${covered}%`));
  });
}

test('criterion 57: the note gives the number of tests there are, not the number there were', async (t) => {
  const { page, pass } = await visitTests(t);
  await page.click('#test-new');
  await page.click('#test-run');
  await pass(6 * 300);
  assert.match(await noteText(page), /\b6\b/);
});

test('criterion 57: after the run the focus is on the button that started it', async (t) => {
  const { page, pass } = await visitTests(t);
  await page.click('#test-run');
  await pass(5 * 300);
  assert.equal(await focused(page), 'test-run');
});

test('criterion 57: after the run the focus stays where the visitor moved it', async (t) => {
  const { page, pass } = await visitTests(t);
  await page.click('#test-run');
  await pass(2 * 300);
  await page.focus('#test-new');
  await pass(3 * 300);
  assert.equal(await page.locator('#test-run').isEnabled(), true);
  assert.equal(await focused(page), 'test-new');
});

test('criterion 58: fixing removes the three tests of a fresh page that have not passed', async (t) => {
  const { page } = await visitTests(t);
  const before = await rows(page);
  await page.click('#test-fix');
  assert.deepEqual(await rows(page), before.filter((row) => !row.failing));
  assert.equal((await rows(page)).length, 2);
  assert.equal(await coverage(page), 113);
  assert.match(await noteText(page), /\b3\b/);
});

test('criterion 58: with none to remove, fixing removes nothing and says so', async (t) => {
  const { page } = await visitTests(t);
  await page.click('#test-fix');
  const before = { rows: await rows(page), coverage: await coverage(page), note: await noteText(page) };
  await page.click('#test-fix');
  assert.deepEqual(await rows(page), before.rows);
  assert.equal(await coverage(page), before.coverage);
  const note = await noteText(page);
  assert.notEqual(note.trim(), '');
  assert.notEqual(note, before.note);
});

for (const random of PICKS) {
  test(`criterion 58: fixing goes by what the tests read after a run (random ${random})`, async (t) => {
    const { page, pass } = await visitTests(t, random);
    await page.click('#test-run');
    await pass(5 * 300);
    const before = { rows: await rows(page), coverage: await coverage(page) };
    const failing = before.rows.filter((row) => row.failing).length;
    assert.equal(failing, before.rows.filter((row) => row.result !== 'Passed').length);

    await page.click('#test-fix');
    assert.deepEqual(await rows(page), before.rows.filter((row) => !row.failing));
    assert.equal(await coverage(page), before.coverage + 3 * failing);
    if (failing) assert.match(await noteText(page), new RegExp(`\\b${failing}\\b`));
  });
}

for (const random of PICKS) {
  test(`criterion 59: a generated test is the first, and has passed already (random ${random})`, async (t) => {
    const { page } = await visitTests(t, random);
    for (const press of [1, 2]) {
      const before = { rows: await rows(page), lines: await linesWritten(page) };
      await page.click('#test-new');
      const [added, ...others] = await rows(page);
      assert.deepEqual(others, before.rows, `press ${press}`);
      assert.equal(added.result, 'Passed');
      assert.notEqual(added.name.trim(), '');
      assert.equal(await linesWritten(page), before.lines + 900);
      assert.ok((await noteText(page)).includes(added.name), 'the note names the test');
    }
  });
}

const visitTests = (t, random = 0) => visit(t, PORTAL + '#tests', { random });

// The table, first row to last. `failing` is what criterion 58 calls a test that has not passed.
function rows(page) {
  return page.locator('#test-rows tr').evaluateAll((all) => all.map((row) => ({
    name: row.querySelector('th').textContent,
    result: row.querySelector('.pill').textContent,
    failing: row.querySelector('.pill').matches('.warn, .bad'),
  })));
}

// In the middle of a run: the tests before `turn` have a result, `turn` is running, and those after it
// read what they read before the run.
async function assertRunning(page, before, turn) {
  const now = await rows(page);
  for (const { result } of now.slice(0, turn)) assert.ok(RESULTS.includes(result), result);
  assert.equal(now[turn].result, 'Running', `test ${turn + 1}`);
  assert.deepEqual(now.slice(turn + 1), before.slice(turn + 1));
  assert.equal(await page.locator('#test-run').isDisabled(), true);
}

const noteText = (page) => page.locator('#test-note').textContent();
const focused = (page) => page.evaluate(() => document.activeElement.id);
