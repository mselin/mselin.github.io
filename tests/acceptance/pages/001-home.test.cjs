// Spec 001, the home page's typed line (criteria 8 to 10).
//
// The line is about how a text changes, not only where it ends, so these tests write down every text
// that #typed has had. The typing begins as soon as the page's script runs, before visit() gives the
// page back. watch() therefore opens the page a second time, with a recorder in place before the
// script, and the tests read the recorder's notes.
//
// The recorder sees what the page holds each time its script has finished a turn, which is also the
// soonest a visitor could see it. A line that is emptied and given its first letter in one turn counts
// as empty at the start: see the first test of criterion 9.

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, HOME } = require('./site.cjs');

const MINUTE = 60_000;

for (const [when, ms] of [['on load', 0], ['a minute later', MINUTE]]) {
  test(`criterion 8: with reduced motion the line has the text of the HTML, ${when}`, async (t) => {
    const { pass, line } = await watch(t, { reducedMotion: 'reduce' });
    await pass(ms);
    const { text, changes } = await line();
    assert.equal(text, await textInHtml(t));
    assert.deepEqual(changes, [], 'the line never changes');
  });
}

test('criterion 9: when the page has loaded the line shows at most one character', async (t) => {
  const { line } = await watch(t);
  const { text } = await line();
  assert.ok(text.length <= 1, `empty, or the first letter typed: "${text}"`);
});

test('criterion 9: every change adds one character at the end or takes one away from the end', async (t) => {
  const { changes } = await typeToTheEnd(t);
  let before = '';
  for (const { text } of changes) {
    const [shorter, longer] = before.length < text.length ? [before, text] : [text, before];
    // The first note may be the empty line itself.
    if (longer !== '') assert.equal(longer.slice(0, -1), shorter, `from "${before}" to "${text}"`);
    before = text;
  }
});

test('criterion 10: at least one other text is typed and erased, and the line ends on the text of the HTML', async (t) => {
  const { text, changes } = await typeToTheEnd(t);
  const html = await textInHtml(t);
  assert.equal(text, html);
  const texts = changes.map((change) => change.text);
  const typed = texts.filter((now, i) => i + 1 < texts.length && texts[i + 1].length < now.length && (i === 0 || texts[i - 1].length < now.length));
  assert.ok(typed.length >= 1, 'a text is typed before the last one');
  assert.ok(!typed.includes(html), 'the texts before the last one are other texts');
  assert.ok(texts.lastIndexOf('') > texts.indexOf(typed.at(-1)), 'and they are erased');
});

test('criterion 10: the class "done" comes with the last text, and nothing changes after it', async (t) => {
  const { pass, line, ...end } = await typeToTheEnd(t);
  assert.equal(end.done, true);
  const early = end.changes.slice(0, -1).filter((change) => change.done);
  assert.deepEqual(early, [], 'not done while there is more to type');
  await pass(MINUTE);
  assert.deepEqual(await line(), { text: end.text, done: true, changes: end.changes });
});

// A visit with a recorder. line() gives the text of #typed, whether its parent has the class "done",
// and every change so far: the text and the class as they were after it.
async function watch(t, options) {
  const { page, pass } = await visit(t, HOME, options);
  await page.addInitScript(record);
  await page.reload();
  const line = () => page.evaluate(() => {
    const typed = document.getElementById('typed');
    return { text: typed.textContent, done: typed.parentElement.classList.contains('done'), changes: window.typedChanges };
  });
  return { pass, line };
}

// Lets the clock run until the line is done. The spec does not say how long that takes. Two minutes is
// far more than anyone would wait for it.
async function typeToTheEnd(t) {
  const { pass, line } = await watch(t);
  for (let waited = 0; waited < 2 * MINUTE; waited += 1000) {
    if ((await line()).done) break;
    await pass(1000);
  }
  return { pass, line, ...await line() };
}

// What the HTML says, from a visitor whose browser runs no scripts.
async function textInHtml(t) {
  const { page } = await visit(t, HOME, { javaScript: false });
  return page.locator('#typed').textContent();
}

// Runs inside the page, before its own scripts: from the moment the HTML has been read, which is just
// before a deferred script or a module runs, it writes down every change to #typed.
function record() {
  window.typedChanges = [];
  document.addEventListener('readystatechange', () => {
    if (document.readyState !== 'interactive') return;
    const typed = document.getElementById('typed');
    const note = () => window.typedChanges.push({ text: typed.textContent, done: typed.parentElement.classList.contains('done') });
    new MutationObserver(note).observe(typed, { childList: true, characterData: true, subtree: true });
  });
}
