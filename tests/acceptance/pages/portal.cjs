// What the tests of the portal share: the names the spec uses for its parts, and how to read the three
// things that many criteria mention, the status line and the two numbers on the Overview.
//
//   const { visit, PORTAL } = require('./site.cjs');
//   const { statusLine, linesWritten } = require('./portal.cjs');
//
// Not here: how one service behaves. That is in the service's own test file.

const { number } = require('./site.cjs');

// The seven services of criterion 7, by id. #search is the eighth view and has no link in the menu.
const SERVICES = ['overview', 'boards', 'repos', 'pipelines', 'tests', 'artifacts', 'settings'];

// The controls that need the script (criteria 7 and 17), by id.
const CONTROLS = ['search-form', 'who', 'slopilot-open', 'replan', 'burn-chart', 'board-tools', 'board-hint', 'branch-tools',
  'run-tools', 'yaml-tools', 'prod-tools', 'test-tools', 'install', 'reset-tools', 'danger-tools'];

// The names a visitor can be (criterion 18), and how a name reads in the middle of a sentence.
const NAMES = ['The human', 'Agent 1', 'Agent 2', 'Agent 3', 'Dave from accounting', 'root', 'The previous contractor'];
const inSentence = (name) => name.replace(/^The /, 'the ');

// The lanes of the board (criterion 26), first to last.
const LANES = ['To Slop', 'Slopping', 'Looks Good To Me', 'Done-ish'];

const statusLine = (page) => page.locator('#toast').textContent();
const linesWritten = async (page) => number(await page.locator('#stat-lines').textContent());
const coverage = async (page) => number(await page.locator('#stat-coverage').textContent());

module.exports = { SERVICES, CONTROLS, NAMES, LANES, inSentence, statusLine, linesWritten, coverage };
