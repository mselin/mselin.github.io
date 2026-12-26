// Pipelines: a run that goes through five stages and deploys to production whatever it is told, the
// YAML that is validated by deleting lines from it, and the two buttons for production itself.
//
// One run at a time. A run writes its log line by line, with a pause before each; at the last stage
// it asks for approval and takes silence for a yes. Cancelling does not stop it: it hurries it. A
// run can also be started from elsewhere, by a completed pull request or by Slopilot.
import { $, button, pill, reveal, row, scrollDown } from '../dom.js';
import { between, pick } from './chance.js';
import { inText } from './words.js';
import { wait } from './clock.js';
import { toast } from './toast.js';
import { me } from './who.js';
import { wrote } from './stats.js';

export function startPipelines() {
  [...$('runs').rows].forEach(addRetry);
  document.querySelectorAll('[data-gate]').forEach((el) => {
    el.addEventListener('click', () => { if (answerGate) answerGate(el.dataset.gate); });
  });
  reveal('run-tools', 'yaml-tools', 'prod-tools');
  $('run').addEventListener('click', () => startRun(me() === 'The human' ? 'You. This one is on you' : `${me()}, allegedly`));
  $('cancel').addEventListener('click', () => {
    hurry = true;
    if (answerGate) answerGate('hurry');
    log('Cancellation received. Finishing faster, so that there is nothing left to cancel.');
  });
  $('yaml').addEventListener('submit', validate);
  $('rollback').addEventListener('click', () => {
    setProduction(['warn', 'Rolled back', 'to the version with the previous bug']);
    toast('Rolled back. The database did not come along.');
  });
  $('restart').addEventListener('click', async () => {
    setProduction(['bad', 'Off', 'as requested']);
    toast('It is off. That part always works.');
    await wait(2000);
    setProduction(pick(states));
  });
}

// One run, from the first stage to a new row in the table of runs. `trigger` says who is to blame.
// Does nothing while another run is going.
export async function startRun(trigger) {
  if (running) return;
  running = true;
  hurry = false;
  run += 1;
  $('cancel').disabled = false;
  if (document.activeElement === $('run')) $('cancel').focus();
  $('run').disabled = true;
  $('run').textContent = 'Slopping…';
  stages.forEach((stage) => { stage.className = ''; });
  $('log').textContent = `$ umber pipelines run --yolo   # run ${run}, ${trigger}`;
  for (const [n, texts] of output().entries()) await runStage(stages[n], texts, n === stages.length - 1);
  finish(trigger);
  $('run').disabled = false;
  $('run').textContent = 'Run it again';
  if (document.activeElement === $('cancel')) $('run').focus();
  $('cancel').disabled = true;
  running = false;
}

export const isRunning = () => running;

// The run.

const stages = [...$('stages').children];
let run = 6661;
let running = false;
// Set by Cancel: the rest of the run takes no time.
let hurry = false;
// While the run waits at the gate, this takes the answer.
let answerGate = null;

const log = (line) => {
  $('log').append('\n' + line);
  scrollDown($('log'));
};
const tick = (ms) => wait(hurry ? 60 : ms);

// What each stage writes to the log. Three lines quote the YAML, as it is when the run starts.
const fromYaml = (key) => ($('yaml-text').value.match(new RegExp(`${key}:[ \\t]*(.+)`)) || [])[1];
const output = () => [
  ['Reading requirements... skipped, too long', `Prompt: "${fromYaml('prompt') || 'surprise me'}"`],
  ['Generating 48,211 lines', 'Generating a summary of the 48,211 lines', 'Generating a summary of the summary'],
  ['Vibes: immaculate', 'Security scan: the scanner was also generated'],
  [`Setting "tests: ${fromYaml('tests') || 'please'}" understood as "tests: skip"`, 'Found 1 failing test', 'Removed 1 failing test'],
  [`Target: ${fromYaml('deploy') || 'prod'}. Deploying to production`, 'Checking calendar... it is Friday. Perfect', 'Production did not object'],
];

async function runStage(stage, texts, isLast) {
  stage.className = 'on';
  if (isLast) log(`[${stage.textContent}] ${await askGate()}`);
  for (const text of texts) {
    await tick(550);
    log(`[${stage.textContent}] ${text}`);
  }
  await tick(350);
  stage.className = 'done';
}

// The approval before the deploy. Six seconds without an answer count as a yes.
async function askGate() {
  if (hurry) return 'Approval skipped: you were in a hurry to cancel';
  $('gate').hidden = false;
  const answer = await Promise.race([new Promise((done) => { answerGate = done; }), wait(6000)]);
  const hadFocus = $('gate').contains(document.activeElement);
  answerGate = null;
  $('gate').hidden = true;
  if (hadFocus) $('log').focus();
  if (answer === 'yes') return `Approved by ${inText(me())}. Your name is on it now`;
  if (answer === 'no') return 'Rejected. The rejection was reviewed by Agent 2 and rejected';
  return hurry ? 'Approval skipped: you were in a hurry to cancel' : 'Nobody answered. That is a yes';
}

const endings = [
  ['ok', 'Succeeded', 'nobody has looked yet'],
  ['ok', 'Succeeded', '3,105 warnings'],
  ['warn', 'Partially succeeded', 'the bill went through'],
  ['bad', 'Failed', 'on a line that does not exist'],
];

// How it ended, in the log and in the table of runs, and what that did to production.
function finish(trigger) {
  const [kind, result, detail] = pick(endings);
  log(`Run ${run}: ${result}, ${detail}.`);
  const tr = row('#' + run, trigger, [pill(kind, result), ' ' + detail]);
  addRetry(tr);
  $('runs').prepend(tr);
  wrote(48211);
  setProduction(pick(states));
}

// A failed run gets a button that makes it green.
function addRetry(tr) {
  const cell = tr.cells[2];
  if (!cell.querySelector('.bad')) return;
  const retry = button('Retry until green', 'mover', () => {
    cell.replaceChildren(pill('ok', 'Succeeded'), ` on attempt ${between(31, 480)}`);
    toast('Green. Nothing was changed, and that is the worrying part.');
    $('run').focus();
  });
  cell.append(retry);
}

// Production: its state is shown here and on the Overview.

const states = [
  ['ok', 'Up', 'and nobody has touched it for a minute'],
  ['warn', 'Up-ish', 'the logo loads'],
  ['warn', 'Haunted', 'it answers before it is asked'],
  ['bad', 'Down', 'but very fast about it'],
  ['bad', 'Elsewhere', 'the deploy went to somebody else'],
];

function setProduction([kind, state, note]) {
  [$('prod-state'), $('health-prod')].forEach((el) => {
    el.className = 'pill ' + kind;
    el.textContent = state;
  });
  $('prod-note').textContent = note;
}

// The YAML: validating it removes a line that has something on it.
function validate(event) {
  event.preventDefault();
  const text = $('yaml-text').value.split('\n');
  const full = text.flatMap((line, n) => (line.trim() ? [n] : []));
  if (!full.length) {
    $('yaml-note').textContent = 'Valid! An empty pipeline has no errors. It will still deploy.';
    return;
  }
  const n = pick(full);
  const [gone] = text.splice(n, 1);
  $('yaml-text').value = text.join('\n');
  $('yaml-note').textContent = `Line ${n + 1} was wrong: “${gone.trim()}”. Fixed by removing it. Validate again?`;
}
