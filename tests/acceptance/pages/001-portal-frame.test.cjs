// Spec 001, the portal's frame (criteria 15 to 19): what surrounds the seven services. One of them is
// shown at a time, the controls that need the script are there, a visitor can be somebody else, and the
// status line says what happened last.
//
// How it goes about it. The tests move between the services as a visitor does, by the address and by the
// links, and look at what is shown, which link is marked and where the focus is. A new address after the
// "#" reaches the page a moment after the click, so follow() waits until the service is there. The 9 seconds
// of the status line are the page's own, which pass() lets go by.
//
// Not here: what the services do. Each has a test file of its own.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, PORTAL } = require('./site.cjs');
const { SERVICES, CONTROLS, NAMES, inSentence, statusLine } = require('./portal.cjs');

const MENU = 'nav[aria-label="Umber services"]';

for (const id of SERVICES) {
  test(`criterion 15: the address #${id} shows that service alone, and marks its link`, async (t) => {
    const { page } = await visit(t, PORTAL + '#' + id);
    await assertOnlyServiceIs(page, id);
  });
}

for (const [what, hash] of [['nothing', ''], ['no service', '#nowhere']]) {
  test(`criterion 15: the page opened with an address that names ${what} shows Overview`, async (t) => {
    const { page } = await visit(t, PORTAL + hash);
    await assertOnlyServiceIs(page, 'overview');
  });
}

test('criteria 15 and 16: a link in the menu shows its service alone, marks the link, and moves the focus to the heading', async (t) => {
  const { page } = await visit(t, PORTAL + '#settings');
  for (const id of SERVICES) {
    await follow(page, page.locator(`${MENU} a[href="#${id}"]`), id);
    await assertOnlyServiceIs(page, id);
    assert.equal(await headingHasFocus(page, id), true, id);
  }
});

test('criterion 16: a link outside the menu does the same', async (t) => {
  const { page } = await visit(t, PORTAL);
  await follow(page, page.locator('#overview a[href="#pipelines"]'), 'pipelines');
  await assertOnlyServiceIs(page, 'pipelines');
  assert.equal(await headingHasFocus(page, 'pipelines'), true);
});

test('criterion 15: going back in the history shows the service the address names again', async (t) => {
  const { page } = await visit(t, PORTAL + '#boards');
  await follow(page, page.locator(`${MENU} a[href="#repos"]`), 'repos');
  await page.goBack();
  await page.locator('#boards').waitFor({ state: 'visible' });
  await assertOnlyServiceIs(page, 'boards');
});

test('criterion 15: the page opened with the address #search shows an empty search, and marks no link', async (t) => {
  const { page } = await visit(t, PORTAL + '#search');
  await assertEmptySearchIsShown(page);
});

test('criteria 15 and 16: an address that changes to #search shows an empty search with the focus on its heading, and marks no link', async (t) => {
  const { page } = await visit(t, PORTAL + '#boards');
  await goTo(page, '#search');
  await assertEmptySearchIsShown(page);
  assert.equal(await headingHasFocus(page, 'search'), true);
});

for (const [what, hash] of [['gets a # that names nothing the page can show', '#nowhere'], ['loses its #', '']]) {
  test(`criterion 16: an address that ${what} changes nothing`, async (t) => {
    const { page } = await visit(t, PORTAL);
    await follow(page, page.locator(`${MENU} a[href="#boards"]`), 'boards');
    // Not the heading, which has the focus already: the page must not put it back there.
    await page.focus('#new-item');
    await goTo(page, hash);
    assert.equal(new URL(page.url()).hash, hash);
    await assertOnlyServiceIs(page, 'boards');
    assert.equal(await page.locator('#new-item').evaluate((el) => el === document.activeElement), true, 'the focus stays where it was');
  });
}

test('criterion 16: the link that skips the menu leaves the service as it is', async (t) => {
  const { page } = await visit(t, PORTAL + '#boards');
  await goTo(page, '#main');
  await assertOnlyServiceIs(page, 'boards');
});

test('criterion 17: with JavaScript every control is shown, each with its service', async (t) => {
  const { page } = await visit(t, PORTAL);
  const seen = new Set();
  for (const service of SERVICES) {
    // The visit begins on Overview: that link is the only one that would lead nowhere new.
    if (service !== 'overview') await follow(page, page.locator(`${MENU} a[href="#${service}"]`), service);
    for (const id of CONTROLS) if (await page.locator('#' + id).isVisible()) seen.add(id);
  }
  assert.deepEqual(CONTROLS.filter((id) => !seen.has(id)), [], 'controls that no service shows');
});

test('criterion 17: with JavaScript the table under the chart is closed', async (t) => {
  const { page } = await visit(t, PORTAL);
  assert.equal(await page.locator('#burn-table').getAttribute('open'), null);
  assert.equal(await page.locator('#burn-table table').isHidden(), true);
});

for (const random of [0, 0.5, 0.999]) {
  test(`criterion 18: each press makes you another of the seven, and says so (random ${random})`, async (t) => {
    const { page } = await visit(t, PORTAL, { random });
    assert.equal(await whoYouAre(page), 'The human');
    for (let press = 1; press <= 9; press++) {
      const before = await whoYouAre(page);
      await page.click('#who');
      const now = await whoYouAre(page);
      assert.notEqual(now, before, `press ${press}`);
      assert.ok(NAMES.includes(now), `press ${press} gave "${now}"`);
      assert.ok((await statusLine(page)).includes(inSentence(now)), `press ${press}: the status line names ${now}`);
    }
  });
}

test('criterion 18: every one of the seven names can come up', async (t) => {
  // Two presses on a fresh page: the first always gives the same name, the second each of the six others.
  const { page, random } = await visit(t, PORTAL);
  const met = new Set();
  for (let other = 0; other < NAMES.length - 1; other++) {
    await page.reload();
    await random(0);
    await page.click('#who');
    met.add(await whoYouAre(page));
    await random((other + 0.5) / (NAMES.length - 1));
    await page.click('#who');
    met.add(await whoYouAre(page));
  }
  assert.deepEqual([...met].sort(), [...NAMES].sort());
});

test('criterion 19: the status line empties 9 seconds after a message', async (t) => {
  const { page, pass } = await visit(t, PORTAL);
  assert.equal(await statusLine(page), '');
  await page.click('#who');
  await pass(8_990);
  assert.notEqual(await statusLine(page), '', 'just before');
  await pass(20);
  assert.equal(await statusLine(page), '', 'just after');
});

test('criterion 19: a newer message starts the 9 seconds again', async (t) => {
  const { page, pass } = await visit(t, PORTAL);
  await page.click('#who');
  await pass(6_000);
  await page.click('#replan');
  const newer = await statusLine(page);
  await pass(8_990);
  assert.equal(await statusLine(page), newer, 'just before, and long after the first message ran out');
  assert.notEqual(newer, '');
  await pass(20);
  assert.equal(await statusLine(page), '', 'just after');
});

// One service is shown, and the menu marks the link to it.
async function assertOnlyServiceIs(page, id) {
  assert.deepEqual(await viewsShown(page), [id], 'the services shown');
  assert.deepEqual(await linksMarked(page), [['#' + id, 'page']], 'the links marked as current');
  assert.equal(await page.locator(`${MENU} a[aria-current]`).count(), 1, 'the marked link is in the menu');
}

// The search is shown and nothing has been searched for. The menu has no link to it.
async function assertEmptySearchIsShown(page) {
  assert.deepEqual(await viewsShown(page), ['search']);
  assert.deepEqual(await linksMarked(page), []);
  assert.equal(await page.locator('#search-summary').isHidden(), true, 'no summary');
  assert.equal(await page.locator('#search-results a').count(), 0, 'no results');
}

async function viewsShown(page) {
  const shown = [];
  for (const view of [...SERVICES, 'search']) if (await page.locator('#' + view).isVisible()) shown.push(view);
  return shown;
}

function linksMarked(page) {
  return page.locator('a[aria-current]').evaluateAll((links) => links.map((a) => [a.getAttribute('href'), a.getAttribute('aria-current')]));
}

function headingHasFocus(page, id) {
  return page.locator(`#${id} h2`).evaluate((heading) => heading === document.activeElement);
}

async function whoYouAre(page) {
  const [, name] = (await page.locator('#who').textContent()).match(/^You are: (.+)$/);
  return name;
}

// Presses a link, and waits until the service it leads to is there.
async function follow(page, link, id) {
  await link.click();
  await page.locator('#' + id).waitFor({ state: 'visible' });
}

// Changes the address, and waits until the page has been told. For an address that should change nothing
// there is nothing else to wait for. The page's own listener was there first, so it has run by then.
function goTo(page, hash) {
  return page.evaluate((to) => new Promise((told) => {
    addEventListener('hashchange', () => told(), { once: true });
    location.hash = to;
  }), hash);
}
