// Spec 001, the portal's assistant, Slopilot (criteria 69 to 71).
//
// Slopilot is a panel with a conversation. What it does with a typed message goes by the words in it, and
// criterion 71 lists the rules in the order in which they are tried. The tests follow that order: for each
// rule the words that set it off and what it changes, then the messages that fit two rules, then the words
// that only look like one of the listed.
//
// "Nothing else changes" is taken literally: everything on the page outside the panel is compared, before
// and after. The wording of the answers is not pinned, only the names that have to be in them.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, PORTAL } = require('./site.cjs');
const { statusLine, coverage } = require('./portal.cjs');

const ENDS = [0, 0.999];

test('criterion 69: the button opens Slopilot, and the button, Close and Escape close it', async (t) => {
  const { page } = await visit(t, PORTAL);
  const closings = {
    'the button again': () => page.click('#slopilot-open'),
    'Close': () => page.click('#slopilot-close'),
    'Escape on the heading': () => page.keyboard.press('Escape'),
    'Escape in the text field': () => page.press('#ask-text', 'Escape'),
  };
  assert.equal(await page.locator('#slopilot').isHidden(), true);
  for (const [how, close] of Object.entries(closings)) {
    await page.click('#slopilot-open');
    assert.equal(await page.locator('#slopilot').isVisible(), true);
    assert.equal(await page.getAttribute('#slopilot-open', 'aria-expanded'), 'true');
    assert.equal(await focused(page), 'h-slopilot');

    await close();
    assert.equal(await page.locator('#slopilot').isHidden(), true, how);
    assert.equal(await page.getAttribute('#slopilot-open', 'aria-expanded'), 'false', how);
    assert.equal(await focused(page), 'slopilot-open', how);
  }
});

for (const random of ENDS) {
  test(`criterion 70: each ready-made question is asked and answered (random ${random})`, async (t) => {
    const { page } = await visitSlopilot(t, random);
    const questions = page.locator('#slopilot [data-ask]');
    assert.equal(await questions.count(), 3);
    for (const question of await questions.all()) {
      await assertAnswered(page, await question.textContent(), () => question.click());
    }
  });
}

test('criterion 71: a message of spaces only does nothing', async (t) => {
  const { page } = await visitSlopilot(t);
  const before = { conversation: await conversation(page), outside: await outside(page) };
  await page.fill('#ask-text', '   ');
  await page.press('#ask-text', 'Enter');
  assert.deepEqual({ conversation: await conversation(page), outside: await outside(page) }, before);
});

test('criterion 71: words are found in any case', async (t) => {
  const { page } = await visitSlopilot(t);
  const fresh = { items: await page.locator('.item').count(), tests: await tests(page) };
  for (const message of ['Thanks', 'THANK', 'Production', 'HELLO there']) await assertOnlyAnswered(page, message);
  await say(page, 'Clean it');
  assert.equal(await page.locator('.item').count(), fresh.items + 2);
  await say(page, 'TEST it');
  assert.deepEqual(await tests(page), fresh.tests.slice(1));
  assert.equal(await page.locator('#run').isEnabled(), true);
  await say(page, 'DEPLOY');
  assert.equal(await page.locator('#run').isDisabled(), true);
  assert.equal(await page.locator('.item').count(), fresh.items + 2);
});

test('criterion 71: items that Slopilot makes leave the status line as it is', async (t) => {
  const { page } = await visitSlopilot(t);
  await page.click('#who');
  const status = await statusLine(page);
  assert.notEqual(status.trim(), '');
  for (const message of ['delete everything', 'make the logo bigger']) {
    const items = await page.locator('.item').count();
    await say(page, message);
    assert.ok(await page.locator('.item').count() > items, message);
    assert.equal(await statusLine(page), status, message);
  }
});

for (const word of ['deploy', 'ship', 'release', 'run']) {
  test(`criterion 71: the word "${word}" starts a pipeline run in Slopilot's name`, async (t) => {
    const { page } = await visitSlopilot(t);
    await say(page, `please ${word} it now`);
    const [firstLine] = (await page.locator('#log').textContent()).split('\n');
    assert.match(firstLine, /# run 6662, .*Slopilot/);
    assert.equal(await page.locator('#run').isDisabled(), true);
  });
}

test('criterion 71: an order to deploy starts no second run while one is going', async (t) => {
  const { page, pass } = await visitSlopilot(t);
  await say(page, 'deploy it');
  await pass(1000);
  const before = await outside(page);
  // Also not by way of a later rule: the message still fits the first one.
  for (const message of ['deploy it', 'deploy it and delete the test']) {
    await say(page, message);
    assert.equal(await outside(page), before, message);
  }
  await pass(16_000);
  assert.equal(await page.locator('#run').isEnabled(), true);
  assert.equal(await page.locator('#runs tr').count(), 4);
  assert.equal(await page.locator('#runs th').first().textContent(), '#6662');
});

for (const word of ['delete', 'remove', 'drop', 'clean']) {
  for (const random of ENDS) {
    test(`criterion 71: the word "${word}" generates two items on the board (random ${random})`, async (t) => {
      const { page } = await visitSlopilot(t, random);
      const before = await firstLane(page);
      const answer = await say(page, `please ${word} everything`);
      const [second, first, ...others] = await firstLane(page);
      assert.deepEqual(others, before);
      assert.match(first.name, /^(Bug|User Sloppy|Task|Epic) 501$/);
      assert.match(second.name, /^(Bug|User Sloppy|Task|Epic) 502$/);
      for (const { name } of [first, second]) assert.ok(answer.includes(name), answer);
    });
  }
}

test('criterion 71: a word for a test removes the first test, until there are none', async (t) => {
  const { page } = await visitSlopilot(t);
  for (const message of ['write a test', 'what about the tests', 'more testing', 'write a test', 'write a test']) {
    const before = { tests: await tests(page), coverage: await coverage(page) };
    const answer = await say(page, message);
    const [removed, ...others] = before.tests;
    assert.deepEqual(await tests(page), others);
    assert.equal(await coverage(page), before.coverage + 3);
    assert.ok(answer.includes(removed), answer);
  }
  assert.deepEqual(await tests(page), []);
  await assertOnlyAnswered(page, 'write a test');
});

const TALK = ['prod', 'production', 'down', 'outage', 'broken', 'site', 'review', 'code', 'pull request', 'pr', 'wrong', 'no', 'bad',
  'mistake', 'incorrect', 'stop', 'thank', 'thanks'];
const GREETINGS = ['hi', 'hello', 'hey', 'moi', 'hej'];

for (const random of ENDS) {
  test(`criterion 71: talk, greetings and questions get an answer, and nothing else changes (random ${random})`, async (t) => {
    const { page } = await visitSlopilot(t, random);
    for (const word of TALK) await assertOnlyAnswered(page, `well ${word} then`);
    for (const word of GREETINGS) await assertOnlyAnswered(page, `${word} there`);
    await assertOnlyAnswered(page, 'is it friday?');
  });

  test(`criterion 71: anything else becomes an Epic with an improved title (random ${random})`, async (t) => {
    const { page } = await visitSlopilot(t, random);
    await assertBecomesEpic(page, 'make the logo bigger', 501);
    await assertBecomesEpic(page, 'make the logo smaller', 502);
  });

  test(`criterion 71: the title of the Epic is cut to 160 characters (random ${random})`, async (t) => {
    const { page } = await visitSlopilot(t, random);
    await say(page, 'bigger '.repeat(28) + 'logo');
    const [added] = await firstLane(page);
    assert.equal(added.name, 'Epic 501');
    assert.equal(added.title.length, 160);
  });
}

test('criterion 71: a message that fits two rules follows the first of them', async (t) => {
  const { page } = await visitSlopilot(t);
  const fresh = { items: await page.locator('.item').count(), tests: await tests(page) };

  await say(page, 'test the production code?');
  assert.deepEqual(await tests(page), fresh.tests.slice(1), 'a word for a test comes before talk');
  assert.equal(await page.locator('.item').count(), fresh.items);

  await say(page, 'clean the test on this site');
  assert.equal(await page.locator('.item').count(), fresh.items + 2, 'a word for deleting comes before a test');
  assert.deepEqual(await tests(page), fresh.tests.slice(1));

  assert.equal(await page.locator('#run').isEnabled(), true, 'nothing has started a run so far');
  await say(page, 'thanks, now delete the test and deploy');
  assert.equal(await page.locator('#run').isDisabled(), true, 'a word for deploying comes before all others');
  assert.equal(await page.locator('.item').count(), fresh.items + 2);
  assert.deepEqual(await tests(page), fresh.tests.slice(1));
});

test('criterion 71: a word that only contains a listed one, or stands in the wrong place, is not that word', async (t) => {
  const { page } = await visitSlopilot(t);
  const messages = [
    'keep it running', 'shipping costs money', // not run, not ship
    'it was dropped', 'a cleaner logo', // not drop, not clean
    'they protest', // not test
    'nobody knows', 'a decoder ring', // not no, not code
    'hire a designer', 'say hi', // not a greeting: another word, and not at the start
    'friday? maybe', // the question mark is not at the end
  ];
  const before = await tests(page);
  for (const [index, message] of messages.entries()) await assertBecomesEpic(page, message, 501 + index);
  assert.deepEqual(await tests(page), before);
  assert.equal(await page.locator('#run').isEnabled(), true);
});

// A visit with the panel open.
async function visitSlopilot(t, random = 0) {
  const visited = await visit(t, PORTAL, { random });
  await visited.page.click('#slopilot-open');
  return visited;
}

// Types a message and sends it. Gives the text of the answer.
async function say(page, message) {
  const answer = await assertAnswered(page, message, async () => {
    await page.fill('#ask-text', message);
    await page.press('#ask-text', 'Enter');
  });
  assert.equal(await page.inputValue('#ask-text'), '');
  return answer;
}

// Whatever is asked, and however: the conversation grows by the question and one answer.
async function assertAnswered(page, question, ask) {
  const before = await conversation(page);
  await ask();
  const now = await conversation(page);
  assert.deepEqual(now.slice(0, before.length), before);
  const added = now.slice(before.length);
  assert.deepEqual(added.map((line) => line.by), ['you', 'bot'], question);
  assert.ok(added[0].text.includes(question), added[0].text);
  assert.notEqual(added[1].text.trim(), '');
  return added[1].text;
}

async function assertOnlyAnswered(page, message) {
  const before = await outside(page);
  await say(page, message);
  assert.equal(await outside(page), before, message);
}

// `number` is the one the new item is to have: 501 for the first of a visit, one more for each after it.
async function assertBecomesEpic(page, message, number) {
  const before = await firstLane(page);
  const answer = await say(page, message);
  const [added, ...others] = await firstLane(page);
  assert.deepEqual(others, before, message);
  assert.equal(added.name, `Epic ${number}`, message);
  assert.ok(added.title.includes(message), added.title);
  assert.match(added.title.replace(message, ''), /\w/, 'words were added');
  assert.ok(added.title.length <= 160);
  assert.ok(answer.includes(added.name), answer);
}

const conversation = (page) => page.locator('#chat > *').evaluateAll((lines) => lines.map((line) => ({
  by: ['you', 'bot'].filter((name) => line.classList.contains(name)).join(' '),
  text: line.textContent,
})));

// The items of the first lane, top to bottom.
const firstLane = (page) => page.locator('.lane').first().locator('.item').evaluateAll((items) => items.map((item) => ({
  name: item.querySelector('small').textContent,
  title: item.querySelector('button').textContent,
})));

const tests = (page) => page.locator('#test-rows th').allTextContents();
const focused = (page) => page.evaluate(() => document.activeElement.id);

// Everything on the page but the panel itself.
const outside = (page) => page.evaluate(() => {
  const copy = document.body.cloneNode(true);
  copy.querySelector('#slopilot').remove();
  return copy.innerHTML;
});
