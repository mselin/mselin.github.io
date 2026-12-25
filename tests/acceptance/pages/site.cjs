// What the page tests share: a visit to one of the site's pages, in a real browser, with nothing left
// to chance.
//
//   const { visit } = require('./site.cjs');
//   test('criterion 20: ...', async (t) => {
//     const { page, pass } = await visit(t, '/umber-devslops/portal/#overview');
//     ...
//   });
//
// How it works. The browser asks for https://mselin.github.io/... and every request is answered from
// the working tree, so there is no server and no port, and the page believes it is where it will be
// published. The page's clock stands still until the test moves it with pass(), and Math.random gives
// the one number the test chose. A test therefore never sleeps, and gives the same result every time.
//
// A visit also checks the criteria that hold for every page of spec 001 (1, 2 and 3), when the test
// ends: nothing was requested from anywhere else, nothing was stored, nothing went wrong. A test does
// not have to ask for that, and cannot forget to.
//
// Not here: anything about one page. That belongs in the page's own test file.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { after } = require('node:test');
const { chromium } = require('playwright');

const ORIGIN = 'https://mselin.github.io';
// The files the pages are served from: this working tree, or another copy of the site named in
// SITE_ROOT. That is how the tests are tried against a page that was broken on purpose.
const ROOT = path.resolve(process.env.SITE_ROOT || path.join(__dirname, '../../..'));

// The moment every visit starts at, by the page's clock.
const START = new Date('2026-01-01T12:00:00Z');

// The three pages of spec 001.
const HOME = '/';
const PRODUCT = '/umber-devslops/';
const PORTAL = '/umber-devslops/portal/';

// One visit. `t` is the test's own context: the visit ends, and is checked, when the test does.
//   random         what Math.random returns, 0 or more and less than 1. Change it later with random().
//   javaScript     false for a visitor whose browser runs no scripts
//   reducedMotion  'reduce' for a visitor who asked for less movement
//   width, height  the size of the window
async function visit(t, address, { random = 0, javaScript = true, reducedMotion = 'no-preference', width = 1280, height = 800 } = {}) {
  const context = await (await browser()).newContext({ javaScriptEnabled: javaScript, reducedMotion, viewport: { width, height } });
  const trouble = [];
  await context.route('**/*', (route) => answer(route, trouble));
  const page = await context.newPage();
  // Nothing on these pages takes long, so a test that waits for something that never comes fails
  // in seconds, not in half a minute.
  page.setDefaultTimeout(5000);
  page.setDefaultNavigationTimeout(30000);
  page.on('pageerror', (error) => trouble.push('uncaught error: ' + error.message));
  page.on('console', (message) => { if (message.type() === 'error') trouble.push('console error: ' + message.text()); });
  await page.addInitScript(fixRandom, random);
  await page.addInitScript(reportPolicyViolations);
  // Installing the clock is not enough: it would run on in real time. Pausing it before the page
  // loads is what makes it stand still, from the page's first timer on and through a reload.
  if (javaScript) {
    await page.clock.install({ time: START });
    await page.clock.pauseAt(START);
  }
  t.after(async () => {
    const stored = javaScript ? await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length })) : { local: 0, session: 0 };
    const cookies = await context.cookies();
    await context.close();
    assert.deepEqual(trouble, [], 'criteria 1 and 3: only this site is asked for files, and nothing goes wrong');
    assert.deepEqual({ ...stored, cookies: cookies.length }, { local: 0, session: 0, cookies: 0 }, 'criterion 2: nothing is stored');
  });
  await page.goto(ORIGIN + address);
  return {
    page,
    // Lets `ms` milliseconds of the page's time go by, running every timer that falls due.
    pass: (ms) => page.clock.runFor(ms),
    // From now on Math.random returns `value`.
    random: (value) => page.evaluate(fixRandom, value),
  };
}

// One browser for all the tests of a file. Node runs each test file in a process of its own.
let launched;
function browser() {
  launched ??= chromium.launch();
  return launched;
}
after(async () => { if (launched) await (await launched).close(); });

// Every request the page makes: a file of the working tree, or trouble.
function answer(route, trouble) {
  const url = new URL(route.request().url());
  if (url.origin !== ORIGIN) {
    trouble.push('request to another site: ' + url.href);
    return route.abort();
  }
  let file = path.join(ROOT, decodeURIComponent(url.pathname));
  if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    trouble.push('no such file: ' + url.pathname);
    return route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not found' });
  }
  return route.fulfill({ path: file });
}

// These two run inside the page, before any of its own scripts.
function fixRandom(value) {
  Math.random = () => value;
}
function reportPolicyViolations() {
  document.addEventListener('securitypolicyviolation', (event) => {
    console.error(`content security policy: ${event.violatedDirective} refused ${event.blockedURI}`);
  });
}

// "48,211" as 48211, "+1,234" as 1234, "104%" as 104.
function number(text) {
  return Number(text.replace(/[^\d.]/g, ''));
}

module.exports = { visit, number, HOME, PRODUCT, PORTAL };
