// Spec 001, the portal's Settings (criteria 64 to 66).
//
// Nothing here stays the way the visitor sets it. A policy turns itself back after 1.4 seconds, which the
// tests watch by moving the page's clock to just before and just after that moment. The factory reset
// loads the page again, so a page that was changed all over is compared with the page as it was loaded.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, PORTAL } = require('./site.cjs');
const { statusLine } = require('./portal.cjs');

// The policies of the page's HTML, in their order, and whether each is on (`data-on`).
const POLICIES = {
  'Run the tests': 'false',
  'Require a human reviewer': 'false',
  'Let agents push to main': 'true',
  'Notify everyone about everything': 'true',
  'Spending limit': 'false',
};

test('criterion 64: each of the five policies has a switch that says whether it is on', async (t) => {
  const { page } = await visitSettings(t);
  assert.equal(await page.locator('#policies li').count(), 5);
  assert.equal(await page.locator('#policies [role="switch"]').count(), 5);
  for (const [name, on] of Object.entries(POLICIES)) {
    assert.equal(await policy(page, name).getAttribute('data-on'), on);
    assert.equal(await switchOf(page, name).getAttribute('aria-checked'), on, name);
  }
});

for (const [name, on] of Object.entries(POLICIES)) {
  test(`criterion 64: "${name}" turns the other way when pressed, and back 1.4 seconds later`, async (t) => {
    const { page, pass } = await visitSettings(t);
    const toggle = switchOf(page, name);
    const state = async () => ({ checked: await toggle.getAttribute('aria-checked'), disabled: await toggle.isDisabled() });
    const turned = { checked: on === 'true' ? 'false' : 'true', disabled: true };

    await toggle.click();
    assert.deepEqual(await state(), turned);
    await pass(1399);
    assert.deepEqual(await state(), turned);
    await pass(1);
    assert.deepEqual(await state(), { checked: on, disabled: false });

    assert.equal(await toggle.evaluate((button) => button === document.activeElement), true, 'the focus is on the switch');
    const status = await statusLine(page);
    assert.ok(status.includes(name), status);
    assert.ok(status.includes(await policy(page, name).getAttribute('data-back')), status);
  });
}

test('criterion 64: the focus stays where the visitor moved it while the policy was turned', async (t) => {
  const { page, pass } = await visitSettings(t);
  await switchOf(page, 'Spending limit').click();
  await pass(700);
  await page.focus('#danger');
  await pass(700);
  assert.equal(await switchOf(page, 'Spending limit').isEnabled(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'danger');
});

test('criterion 65: a factory reset brings back the page as it was at first', async (t) => {
  const { page } = await visitSettings(t);
  const first = await wholePage(page);

  await page.click('#who');
  await page.click('#danger');
  await open(page, 'boards');
  await page.click('#new-item');
  await open(page, 'tests');
  await page.click('#test-fix');
  await open(page, 'artifacts');
  await page.fill('#package', 'soon-forgotten');
  await page.click('#install button[type="submit"]');
  await open(page, 'settings');
  assert.notEqual(await wholePage(page), first);

  await Promise.all([page.waitForEvent('load'), page.click('#reset')]);
  assert.equal(await wholePage(page), first);
  assert.equal(await page.locator('#who').textContent(), 'You are: The human');
  assert.equal(await page.locator('.item').count(), 9);
});

test('criterion 66: the danger button has a new text on each press, and its first again on the fourth', async (t) => {
  const { page } = await visitSettings(t);
  const label = () => page.locator('#danger').textContent();
  const first = await label();
  let last = first;
  for (const press of [1, 2, 3]) {
    await page.click('#danger');
    const now = await label();
    assert.notEqual(now, last, `press ${press} changes the text`);
    assert.notEqual(now, first, `press ${press} does not bring back the first text`);
    last = now;
  }
  const status = await statusLine(page);
  await page.click('#danger');
  assert.equal(await label(), first);
  assert.notEqual((await statusLine(page)).trim(), '');
  assert.notEqual(await statusLine(page), status, 'the message comes with the fourth press');
});

const visitSettings = (t) => visit(t, PORTAL + '#settings');

const policy = (page, name) => page.locator('#policies li').filter({ has: page.getByText(name, { exact: true }) });
const switchOf = (page, name) => page.locator('#policies').getByRole('switch', { name, exact: true });

async function open(page, service) {
  await page.click(`nav a[href="#${service}"]`);
  await page.locator('#' + service).waitFor();
}

// Everything in the page: its elements, and what its fields hold, which the elements do not show.
function wholePage(page) {
  return page.evaluate(() => document.body.innerHTML
    + JSON.stringify([...document.querySelectorAll('input, select, textarea')].map((field) => [field.id, field.value])));
}
