// Test Plans: a table of tests that can be run, "fixed" and added to. Running them gives each a
// result by chance. Fixing the failures deletes them, and coverage goes up either way.
//
// The table in the page is the list: there is no other record of the tests. Search and Slopilot ask
// for their names, and Slopilot removes one when it is asked to test something.
import { $, giveBack, pill, reveal, row } from '../dom.js';
import { between, pick } from './chance.js';
import { count } from './words.js';
import { wait } from './clock.js';
import { cover, wrote } from './stats.js';

export function startTestPlans() {
  reveal('test-tools');
  $('test-run').addEventListener('click', runAll);
  $('test-fix').addEventListener('click', () => {
    const bad = failing();
    bad.forEach((tr) => tr.remove());
    const coverage = cover(bad.length * 3);
    sum(bad.length ? `Fixed ${bad.length} failing ${bad.length === 1 ? 'test' : 'tests'} by deleting ${bad.length === 1 ? 'it' : 'them'}. Coverage went up to ${coverage}%.` : 'No failing tests left. Suspicious, but we are not going to check.');
  });
  $('test-new').addEventListener('click', () => {
    const name = pick(newNames);
    $('test-rows').prepend(row(name, [pill('ok', 'Passed')], 'Passed before it was written'));
    wrote(900);
    sum(`Generated “${name}”: 900 lines, 1 assertion.`);
  });
}

export const testNames = () => tests().map((tr) => tr.cells[0].textContent);

// Removes the first test in the table and gives its name back, or null when none is left.
export function dropFirstTest() {
  const [first] = tests();
  if (!first) return null;
  first.remove();
  return first.cells[0].textContent;
}

const newNames = ['true should still be true', 'the function returns something', 'nothing happens when nothing happens', 'the test runs', 'the AI is sorry'];
const passes = ['Passed on attempt 9', 'Expected true, got true-ish', 'The assertion was removed', 'Mocked, including the test'];

const tests = () => [...$('test-rows').rows];
// Flaky counts as failing. It is the honest result.
const failing = () => tests().filter((tr) => tr.querySelector('.bad, .warn'));
const sum = (text) => { $('test-note').textContent = text; };

function setTest(tr, kind, result, note) {
  tr.cells[1].replaceChildren(pill(kind, result));
  tr.cells[2].textContent = note;
}

// Half of the results are a pass, with an excuse.
const result = () => pick([['ok', 'Passed', pick(passes)], ['ok', 'Passed', pick(passes)], ['warn', 'Flaky', 'Try it on a Tuesday'], ['bad', 'Failed', 'Blamed on the network']]);

async function runAll() {
  $('test-run').disabled = true;
  sum('Running the tests. Please do not look at them: they get nervous.');
  for (const tr of tests()) {
    setTest(tr, 'warn', 'Running', '…');
    await wait(300);
    setTest(tr, ...result());
  }
  const bad = failing().length;
  const coverage = cover(between(2, 9));
  sum(tests().length ? `${count(tests().length, 'test')}, ${bad} of them honest. Pass rate rounded up to 100%. Coverage is now ${coverage}%.` : `0 tests, 0 failures. A perfect score. Coverage is now ${coverage}%.`);
  $('test-run').disabled = false;
  giveBack($('test-run'));
}
