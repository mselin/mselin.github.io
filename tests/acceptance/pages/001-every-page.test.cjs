// Spec 001, the criteria that hold for every page (1 to 4) and for a visitor without JavaScript (5 to 7).
//
// Criteria 1, 2 and 3 are checked by every visit, in every test file, when its test ends: see site.cjs.
// The tests here only make sure that each page has had a visit of its own.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, HOME, PRODUCT, PORTAL } = require('./site.cjs');
const { SERVICES, CONTROLS } = require('./portal.cjs');

const PAGES = { home: HOME, 'product page': PRODUCT, portal: PORTAL };

for (const [name, address] of Object.entries(PAGES)) {
  test(`criteria 1, 2 and 3: the ${name} asks only this site for files, stores nothing, and nothing goes wrong`, async (t) => {
    const { page, pass } = await visit(t, address);
    await pass(60_000);
    assert.equal(new URL(page.url()).pathname, address);
  });
}

const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'";

for (const name of ['product page', 'portal']) {
  test(`criterion 4: the ${name} carries the content security policy, word for word`, async (t) => {
    const { page } = await visit(t, PAGES[name]);
    const policies = page.locator('meta[http-equiv="Content-Security-Policy"]');
    assert.equal(await policies.count(), 1);
    assert.equal(await policies.getAttribute('content'), POLICY);
  });
}

test('criterion 5: without JavaScript the home page shows the typed line as the HTML has it', async (t) => {
  const { page } = await visit(t, PAGES.home, { javaScript: false });
  assert.equal(await page.locator('#typed').textContent(), 'Full-stack and DevOps engineer · homelab builder');
});

test('criterion 6: without JavaScript the product page keeps its three tools hidden', async (t) => {
  const { page } = await visit(t, PAGES['product page'], { javaScript: false });
  for (const id of ['estimate', 'more-tools', 'sales']) assert.equal(await page.locator('#' + id).isHidden(), true, id);
});

test('criterion 7: without JavaScript the portal shows every service and hides the controls', async (t) => {
  const { page } = await visit(t, PAGES.portal, { javaScript: false });
  for (const id of SERVICES) assert.equal(await page.locator('#' + id).isVisible(), true, id);
  assert.equal(await page.locator('#search').isHidden(), true);
  assert.equal(await page.locator('#burn-table').getAttribute('open'), '');
  for (const id of CONTROLS) assert.equal(await page.locator('#' + id).isHidden(), true, id);
});
