// Spec 001, the portal's Search (criteria 67 and 68).
//
// The search shows what does not match, and counts what does. So a test reads for itself what there is to
// find, the names in the four services' own lists, and works out from those what the search has to say.
// It searches again after installing, generating and removing things, to see that the search looks at the
// page as it is and not as it was loaded.
//
// Which things are shown is picked at random: those tests are repeated with Math.random at both ends. The
// search comes into view a moment after the form is sent, when the browser reports the new address, so a
// search here waits until the focus has reached the heading.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, PORTAL } = require('./site.cjs');
const { SERVICES } = require('./portal.cjs');

const ENDS = [0, 0.999];
const SEARCHED = ['#boards', '#repos', '#tests', '#artifacts'];

for (const random of ENDS) {
  test(`criterion 67: a search shows five things that do not match (random ${random})`, async (t) => {
    const { page } = await visit(t, PORTAL + '#pipelines', { random });
    for (const text of ['login', 'LOGIN', 'Bug', 'works', 'there is no such thing']) {
      await search(page, text);
      assert.equal((await assertResults(page, text)).length, 5, text);
    }
  });

  test(`criterion 67: a search shows fewer than five things when fewer do not match (random ${random})`, async (t) => {
    const { page } = await visit(t, PORTAL, { random });
    // Hardly a name on the page is without an e, in one case or the other: the search has to do with
    // the two that are left.
    assert.equal((await things(page)).filter((thing) => !contains(thing, 'e')).length, 2);
    for (const text of ['e', 'E']) {
      await search(page, text);
      assert.equal((await assertResults(page, text)).length, 2, text);
    }
  });
}

test('criterion 67: a search from another service shows the search and nothing else', async (t) => {
  const { page } = await visit(t, PORTAL + '#boards');
  assert.equal(await page.locator('#search').isHidden(), true);
  await search(page, 'login');
  assert.equal(await page.locator('#search').isVisible(), true);
  for (const id of SERVICES) assert.equal(await page.locator('#' + id).isHidden(), true, id);
});

test('criterion 67: a search while the search is shown puts the focus on its heading again', async (t) => {
  const { page } = await visit(t, PORTAL);
  // The same text twice, then another: neither may be taken for nothing new.
  for (const text of ['login', 'login', 'rust']) {
    await search(page, text);
    assert.equal(await page.locator('#search').isVisible(), true);
    await assertResults(page, text);
  }
});

test('criterion 67: a search for spaces only does nothing', async (t) => {
  const { page } = await visit(t, PORTAL + '#boards');
  const sendSpaces = async () => {
    await page.fill('#search-text', '   ');
    const before = await shown(page);
    await page.press('#search-text', 'Enter');
    assert.deepEqual(await shown(page), before);
  };
  await sendSpaces();
  assert.equal(new URL(page.url()).hash, '#boards');
  assert.equal(await page.locator('#search').isHidden(), true);

  // Nor does it touch the results of an earlier search.
  await search(page, 'login');
  await sendSpaces();
});

test('criterion 68: on a fresh page three things match "login", in any case', async (t) => {
  const { page } = await visit(t, PORTAL);
  for (const text of ['login', 'LOGIN', 'Login']) {
    await search(page, text);
    assert.equal(await matching(page, text), 3, text);
  }
});

for (const random of ENDS) {
  test(`criterion 68: when nothing matches, the only number is the made-up total (random ${random})`, async (t) => {
    const { page } = await visit(t, PORTAL, { random });
    await search(page, 'there is no such thing');
    const numbers = await numbersGiven(page, 'there is no such thing');
    assert.equal(numbers.length, 1);
    assert.ok(numbers[0] >= 1000, `${numbers[0]} is no made-up total`);
  });
}

test('criterion 68: names and titles are searched in all four services, and nothing else is', async (t) => {
  const { page } = await visit(t, PORTAL);
  const found = {
    'Epic 1': 1, // the name of an item
    'dark mode': 1, // the title of an item
    'README': 1, // a file
    'production works': 1, // a test
    'left-pad': 1, // a package
    'Agent 1': 0, // who made a commit
    'hallucinated': 0, // the description of a package
    'there is no such thing': 0,
  };
  for (const [text, count] of Object.entries(found)) {
    await search(page, text);
    assert.equal(await matching(page, text), count, text);
  }
});

for (const random of ENDS) {
  test(`criterion 68: what was added since is found, and what was removed is not (random ${random})`, async (t) => {
    const { page } = await visit(t, PORTAL, { random });

    await open(page, 'artifacts');
    await page.fill('#package', 'login-with-slop');
    await page.click('#install button[type="submit"]');
    assert.ok(await assertCount(page, 'login') >= 4, 'the new package is found');

    await open(page, 'boards');
    await page.click('#new-item');
    await page.click('#new-item');
    const added = await page.locator('.lane').first().locator('.item small:first-child').first().textContent();
    assert.equal(await assertCount(page, added), 1);

    await open(page, 'tests');
    await page.click('#test-new');
    const generated = await page.locator('#test-rows th').first().textContent();
    assert.ok(await assertCount(page, generated) >= 1, 'the new test is found');

    await open(page, 'tests');
    await page.click('#test-fix');
    assert.equal(await assertCount(page, 'production works'), 0);
  });
}

// Sends the search form, and waits until the search has come into view.
async function search(page, text) {
  await page.fill('#search-text', text);
  await page.press('#search-text', 'Enter');
  await page.waitForFunction(() => document.activeElement.id === 'h-search', null, { timeout: 5000 });
}

// What a search would change: the address, the search itself, and where the focus is.
const shown = (page) => page.evaluate(() => ({
  address: location.href,
  search: document.querySelector('#search').outerHTML,
  focus: document.activeElement.id,
}));

const contains = (thing, text) => thing.toLowerCase().includes(text.toLowerCase());

async function open(page, service) {
  await page.click(`nav a[href="#${service}"]`);
  await page.locator('#' + service).waitFor();
}

// What criterion 67 says of every search, whatever was picked. Gives the texts of the results.
async function assertResults(page, text) {
  assert.ok((await page.locator('#search-sub').textContent()).includes(text), 'the text is quoted');
  assert.equal(await page.locator('#search-summary').isVisible(), true);
  assert.notEqual((await page.locator('#search-text-out').textContent()).trim(), '');

  const links = await page.locator('#search-results li').evaluateAll((all) => all.map((result) => {
    const link = result.querySelector('a');
    return { text: link.textContent, href: link.getAttribute('href') };
  }));
  for (const link of links) {
    assert.ok(!contains(link.text, text), `"${link.text}" contains "${text}"`);
    assert.ok(SEARCHED.includes(link.href), link.href);
  }
  const texts = links.map((link) => link.text);
  assert.equal(new Set(texts).size, texts.length, 'no result is there twice');
  return texts;
}

// Searches, and holds the number the page gives against the lists themselves. Gives that number.
async function assertCount(page, text) {
  const expected = (await things(page)).filter((thing) => contains(thing, text)).length;
  await search(page, text);
  const count = await matching(page, text);
  assert.equal(count, expected, text);
  return count;
}

// The number of things that match, as #search-sub gives it. The line also quotes the text, and claims a
// number of results in the thousands. When nothing matches it says so in words, without a number.
async function matching(page, text) {
  const small = (await numbersGiven(page, text)).filter((value) => value < 1000);
  assert.ok(small.length <= 1, `${small} cannot all be the number of matches`);
  assert.notEqual(small[0], 0);
  return small[0] ?? 0;
}
async function numbersGiven(page, text) {
  const line = (await page.locator('#search-sub').textContent()).replace(text, '');
  return (line.match(/\d[\d,]*/g) ?? []).map((written) => Number(written.replaceAll(',', '')));
}

// Everything there is to find: "name title" for an item on the board, the name for a file, a test and a
// package.
function things(page) {
  return page.evaluate(() => {
    const items = [...document.querySelectorAll('.item')].map((item) => `${item.querySelector('small').textContent} ${item.querySelector('button').textContent}`);
    const names = [...document.querySelectorAll('#files th, #test-rows th, #packages th')].map((name) => name.textContent);
    return [...items, ...names];
  });
}
