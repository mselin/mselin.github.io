// Spec 001, the portal's Artifacts (criteria 60 to 63).
//
// The service is a table of packages that only grows: installing one adds three, removing one adds two,
// until there are more than 40. A test reads the whole table before and after, so that a row that went
// missing or moved is noticed as well as the ones that were added.
//
// The names of the packages nobody asked for, and the growth in storage and lines, are picked at random.
// The tests of them are repeated with Math.random at both ends of its range.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, number, PORTAL } = require('./site.cjs');
const { linesWritten } = require('./portal.cjs');

// The lines written grow by one of 2,687 amounts, and 0.999 would not reach the largest.
const ENDS = [0, 0.9999];

test('criterion 60: there are five packages, each with a button to remove it', async (t) => {
  const { page } = await visitArtifacts(t);
  assert.equal((await packages(page)).length, 5);
  await assertRemovable(page);
});

for (const random of ENDS) {
  test(`criterion 61: installing a package adds it and two others (random ${random})`, async (t) => {
    const { page } = await visitArtifacts(t, random);
    const before = { packages: await packages(page), storage: await storage(page), lines: await linesWritten(page) };
    assert.equal(await page.locator('#storage').textContent(), '1.9 TiB');

    await install(page, 'moment-of-silence');
    const now = await packages(page);
    assert.deepEqual(now.slice(3), before.packages);
    assert.equal(now[0].name, 'moment-of-silence');
    assert.equal(now[0].version, '0.0.1');
    await assertRemovable(page);

    assertBetween(await storage(page) - before.storage, 0.1, 0.9);
    assert.match(await page.locator('#storage').textContent(), /^\d+\.\d TiB$/);
    assertBetween(await linesWritten(page) - before.lines, 21_400, 290_000);
    assert.ok((await note(page)).includes('moment-of-silence'), 'the note names the package');
    assert.equal(await page.inputValue('#package'), '');
  });
}

test('criterion 61: a name of spaces only installs nothing', async (t) => {
  const { page } = await visitArtifacts(t);
  const all = async () => [await packages(page), await storage(page), await linesWritten(page), await note(page)];
  const before = await all();
  await install(page, '   ');
  assert.deepEqual(await all(), before);
});

for (const random of ENDS) {
  test(`criterion 62: removing a package puts two at the top in its place (random ${random})`, async (t) => {
    const { page } = await visitArtifacts(t, random);
    const before = { packages: await packages(page), storage: await storage(page) };
    const removed = 'left-pad-enterprise';

    await remove(page, removed);
    const [beta, stable, ...others] = await packages(page);
    assert.deepEqual(others, before.packages.filter(({ name }) => name !== removed));
    assert.equal(beta.version, '0.0.1-beta');
    assert.equal(stable.version, '1.0.0');
    for (const { description } of [beta, stable]) assert.ok(description.includes(removed), description);
    await assertRemovable(page);

    assert.ok(await storage(page) > before.storage, 'the storage grows');
    assert.ok((await note(page)).includes(removed), 'the note names the package');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'package');
  });
}

test('criterion 63: removing a package adds two when 40 are left after the removal, and none when more are', async (t) => {
  const { page } = await visitArtifacts(t);
  for (let count = 1; count <= 12; count++) await install(page, `package-number-${count}`);
  assert.equal((await packages(page)).length, 41);

  await remove(page, 'package-number-1');
  assert.equal((await packages(page)).length, 42, '40 were left, and two were added');

  const before = await packages(page);
  await remove(page, 'package-number-2');
  assert.deepEqual(await packages(page), before.filter(({ name }) => name !== 'package-number-2'), '41 were left, and none was added');
});

const visitArtifacts = (t, random = 0) => visit(t, PORTAL + '#artifacts', { random });

// The table, first row to last.
function packages(page) {
  return page.locator('#packages tr').evaluateAll((rows) => rows.map((row) => {
    const [version, description] = row.querySelectorAll('td');
    return { name: row.querySelector('th').textContent, version: version.textContent, description: description.textContent };
  }));
}

async function install(page, name) {
  await page.fill('#package', name);
  await page.click('#install button[type="submit"]');
}
const removeButton = (within, name) => within.getByRole('button', { name: `Remove ${name}`, exact: true });
const remove = (page, name) => removeButton(page.locator('#packages'), name).click();

// Every row has the button that removes the package of that row.
async function assertRemovable(page) {
  for (const [index, { name }] of (await packages(page)).entries()) {
    assert.equal(await removeButton(page.locator('#packages tr').nth(index), name).count(), 1, name);
  }
}

// The growth in tenths of a TiB is not exact in binary: 2.0 - 1.9 is a little more than 0.1.
function assertBetween(growth, least, most) {
  const rounded = Math.round(growth * 10) / 10;
  assert.ok(rounded >= least && rounded <= most, `grew by ${rounded}, not ${least} to ${most}`);
}

const storage = async (page) => number(await page.locator('#storage').textContent());
const note = (page) => page.locator('#install-note').textContent();
