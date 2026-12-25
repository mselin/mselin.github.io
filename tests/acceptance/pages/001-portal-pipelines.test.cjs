// Spec 001, the portal's Pipelines: criteria 48 to 56.
//
// Most of this is one thing, a pipeline run: it takes its time, writes a log, stops once to ask for
// approval, and ends with a result picked at random. The tests start a run, move the page's clock in
// small steps to watch it go or in one big step to reach its end, and read what the page shows. How long
// a stage takes is not in the spec, so a test that needs a certain moment steps until it sees it.
//
// report() reads everything about a run at once. assertEnded() is criterion 52, and every test that lets
// a run end asks for it, whatever happened on the way: approved, rejected, ignored or cancelled.
//
// Not here: the run that a completed pull request starts (criterion 47, with Repos) and the one Slopilot
// starts (criterion 71), except that neither may start while another run is going (criterion 53).

const assert = require('node:assert/strict');
const test = require('node:test');
const { visit, PORTAL } = require('./site.cjs');
const { inSentence, linesWritten } = require('./portal.cjs');

const PIPELINES = PORTAL + '#pipelines';
const LOWEST = 0;
const HIGHEST = 0.999;
// Enough different numbers for a random choice to give each kind of result.
const SPREAD = [0, 0.2, 0.4, 0.6, 0.8, 0.999];

const FIRST_RUN = 6662;
const LONGEST_RUN = 16_000;
// How far the clock moves at a time when a test watches a run.
const STEP = 100;

for (const random of [LOWEST, HIGHEST]) {
  test(`criterion 48: only a failed run has Retry until green, and it makes the run succeed (random ${random})`, async (t) => {
    const { page } = await visit(t, PIPELINES, { random });
    assert.equal(await page.locator('#cancel').isDisabled(), true);
    const failed = await assertOnlyFailedRunsHaveRetry(page);
    assert.equal(failed, 1);

    const run = page.locator('#runs tr').filter({ has: page.locator('.pill.bad') });
    const name = await run.locator('th').textContent();
    await run.getByRole('button', { name: 'Retry until green' }).click();
    await assertRetried(page, name);
  });
}

// The number of failed runs, each of which has the button. The others have no button at all.
async function assertOnlyFailedRunsHaveRetry(page) {
  const runs = await page.locator('#runs tr').evaluateAll((rows) => rows.map((row) => ({
    failed: row.querySelector('.pill.bad') !== null,
    buttons: [...row.querySelectorAll('button')].map((button) => button.textContent),
  })));
  for (const { failed, buttons } of runs) assert.deepEqual(buttons, failed ? ['Retry until green'] : []);
  return runs.filter(({ failed }) => failed).length;
}

async function assertRetried(page, name) {
  const result = page.locator('#runs tr').filter({ hasText: name }).locator('td').last();
  assert.equal(await result.locator('.pill.ok').textContent(), 'Succeeded');
  const [, attempt] = (await result.textContent()).match(/^Succeeded on attempt (\d+)$/);
  assert.ok(attempt >= 31 && attempt <= 480, `${attempt} is from 31 to 480`);
  assert.equal(await focused(page), 'run');
}

// A run, from the first line to the last.

const STAGES = ['Prompt', 'Generate', 'Vibe check', 'Skip tests', 'Deploy to prod'];
const LINES_PER_STAGE = [2, 3, 2, 3, 4];

for (const random of [LOWEST, HIGHEST]) {
  test(`criterion 49: the five stages take their turn and write their lines, in less than 16 seconds (random ${random})`, async (t) => {
    const { page, pass } = await visit(t, PIPELINES, { random });
    await page.locator('#run').click();
    let now = await report(page);
    let turn = 0;
    let time = 0;
    while (now.going) {
      assert.equal(now.cancel, true, '#cancel is enabled');
      assert.equal(now.focus, 'cancel');

      const on = now.stages.indexOf('on');
      assert.ok(on === turn || on === turn + 1, `stage ${on} comes after stage ${turn}`);
      turn = on;
      assert.deepEqual(now.stages, STAGES.map((_, n) => (n < on ? 'done' : n === on ? 'on' : '')));
      const written = linesPerStage(now.log);
      assert.deepEqual(written.slice(0, on), LINES_PER_STAGE.slice(0, on), 'a finished stage has written its lines');
      assert.deepEqual(written.slice(on + 1), STAGES.slice(on + 1).map(() => 0), 'a later stage has written none');

      const before = now.log;
      await pass(STEP);
      time += STEP;
      assert.ok(time < LONGEST_RUN, 'the run takes less than 16 seconds');
      now = await report(page);
      assert.deepEqual(now.log.slice(0, before.length), before, 'the log only grows');
    }
    assert.equal(turn, STAGES.length - 1);
    assert.deepEqual(now.stages, STAGES.map(() => 'done'));
    assert.deepEqual(linesPerStage(now.log), LINES_PER_STAGE);
  });
}

test('criterion 49: the log starts again with the number of the run and who started it', async (t) => {
  const { page, pass } = await visit(t, PIPELINES, { random: HIGHEST });
  await page.locator('#run').click();
  const first = await report(page);
  assert.equal(first.log.length, 1);
  assert.match(first.log[0], /^\$ umber pipelines run --yolo {3}# run 6662, You/);
  await pass(LONGEST_RUN);

  const name = await becomeSomebodyElse(page);
  await page.locator('#run').click();
  const second = await report(page);
  assert.equal(second.log.length, 1);
  assert.match(second.log[0], /^\$ umber pipelines run --yolo {3}# run 6663, ./);
  assert.ok(inSentence(second.trigger).includes(inSentence(name)), `"${second.trigger}" names ${name}`);
});

test('criterion 49: a run leaves the focus alone when it is not on #run', async (t) => {
  const { page } = await visit(t, PIPELINES);
  await page.locator('#who').focus();
  await page.locator('#run').dispatchEvent('click');
  assert.equal((await report(page)).going, true);
  assert.equal(await focused(page), 'who');
});

test('criterion 50: the log quotes the prompt, the tests and the deploy of the YAML', async (t) => {
  const { page, pass } = await visit(t, PIPELINES);
  for (const values of [['paint it beige', 'on Sundays only', 'the moon'], ['as you were', 'ask Dave', 'a drawer']]) {
    const [prompt, tests, deploy] = values;
    await page.locator('#yaml-text').fill(`steps:\n  - prompt: ${prompt}\n  - tests: ${tests}\n  - deploy: ${deploy}\n    approval: assumed`);
    await page.locator('#run').click();
    await pass(LONGEST_RUN);
    const { log } = await report(page);
    for (const value of values) assert.ok(log.some((line) => line.includes(value)), `the log quotes ${value}`);
  }
});

// The approval. Each way to answer ends the wait and lets the run go on to its end.

for (const [answer, button] of [['Approve', 'yes'], ['Reject', 'no']]) {
  test(`criterion 51: ${answer} writes a line, and the run goes on`, async (t) => {
    const { page, pass } = await visit(t, PIPELINES, { random: HIGHEST });
    for (const n of [0, 1]) {
      const name = n === 0 ? 'The human' : await becomeSomebodyElse(page);
      const lines = await linesWritten(page);
      await page.locator('#run').click();
      await passUntilApproval(page, pass);
      const waiting = await report(page);

      await page.locator(`#gate [data-gate="${button}"]`).click();
      const answered = await report(page);
      assert.equal(answered.gate, false);
      assert.equal(answered.focus, 'log');
      assert.equal(answered.log.length, waiting.log.length + 1);
      // Only the approval is signed.
      assert.equal(answered.log.at(-1).includes(inSentence(name)), answer === 'Approve', answered.log.at(-1));

      await pass(LONGEST_RUN);
      await assertEnded(page, FIRST_RUN + n, lines);
      assert.equal(await focused(page), 'log');
    }
  });
}

for (const inside of [true, false]) {
  test(`criterion 51: without an answer the run waits 6 seconds and goes on, with the focus ${inside ? 'in' : 'outside'} the question`, async (t) => {
    const { page, pass } = await visit(t, PIPELINES);
    const lines = await linesWritten(page);
    await page.locator('#run').click();
    assert.equal(await page.locator('#gate').isHidden(), true);
    await passUntilApproval(page, pass);
    const waiting = await report(page);
    await page.locator(inside ? '#gate [data-gate="no"]' : '#who').focus();

    // The question appeared at some moment of the last step.
    await pass(6000 - 2 * STEP);
    const stillWaiting = await report(page);
    assert.equal(stillWaiting.gate, true);
    assert.deepEqual(stillWaiting.log, waiting.log);
    await pass(2 * STEP);
    const goesOn = await report(page);
    assert.equal(goesOn.gate, false);
    assert.equal(goesOn.focus, inside ? 'log' : 'who');

    await pass(LONGEST_RUN);
    await assertEnded(page, FIRST_RUN, lines);
  });
}

test('criterion 51: an answer leaves the focus alone when it is not in the question', async (t) => {
  const { page, pass } = await visit(t, PIPELINES);
  for (const button of ['yes', 'no']) {
    await page.locator('#run').click();
    await passUntilApproval(page, pass);
    await page.locator('#who').focus();
    await page.locator(`#gate [data-gate="${button}"]`).dispatchEvent('click');
    assert.equal(await page.locator('#gate').isHidden(), true);
    assert.equal(await focused(page), 'who');
    await pass(LONGEST_RUN);
  }
});

// The end of a run.

test('criterion 52: whatever the result, the log, the table, the numbers and the buttons agree on it', async (t) => {
  const { page, pass, random } = await visit(t, PIPELINES);
  const results = [];
  for (const [n, value] of SPREAD.entries()) {
    await random(value);
    const lines = await linesWritten(page);
    await page.locator('#run').click();
    await pass(LONGEST_RUN);
    results.push(await assertEnded(page, FIRST_RUN + n, lines));
    assert.equal(await focused(page), 'run', 'the focus is back from #cancel');
  }
  // Without both kinds the check of the Retry button would say nothing.
  assert.ok(results.includes('Failed'), 'one of the runs failed');
  assert.ok(results.some((result) => result !== 'Failed'), 'one of the runs did not fail');

  const failed = `#${FIRST_RUN + results.indexOf('Failed')}`;
  await page.locator('#runs tr').filter({ hasText: failed }).getByRole('button', { name: 'Retry until green' }).click();
  await assertRetried(page, failed);
});

test('criterion 52: the end of a run leaves the focus alone when it is not on #cancel', async (t) => {
  const { page, pass } = await visit(t, PIPELINES);
  await page.locator('#run').click();
  await page.locator('#who').focus();
  await pass(LONGEST_RUN);
  assert.equal((await report(page)).going, false);
  assert.equal(await focused(page), 'who');
});

// Criterion 52, for run `n` of a page that had `lines` lines written when the run started. Gives the
// result.
async function assertEnded(page, n, lines) {
  const { log, trigger, going, cancel, gate } = await report(page);
  assert.equal(going, false, '#run is enabled');
  assert.equal(cancel, false, '#cancel is disabled');
  assert.equal(gate, false, '#gate is hidden');

  const [, number, result] = log.at(-1).match(/^Run (\d+): ([^,]+), .+\.$/);
  assert.equal(Number(number), n);
  const row = page.locator('#runs tr').first();
  assert.equal(await row.locator('th').textContent(), `#${n}`);
  assert.equal(await row.locator('td').first().textContent(), trigger);
  assert.equal(await row.locator('td').last().locator('.pill').textContent(), result);
  assert.equal(await row.locator('.pill.bad').count(), result === 'Failed' ? 1 : 0);
  await assertOnlyFailedRunsHaveRetry(page);

  assert.equal(await linesWritten(page) - lines, 48_211);
  await production(page);
  return result;
}

// One run at a time.

test('criterion 53: nothing starts a run while one is going', async (t) => {
  const { page, pass } = await visit(t, PIPELINES);
  await page.locator('#run').click();
  await pass(1000);
  const { log: [firstLine] } = await report(page);
  assert.equal(await page.locator('#run').isDisabled(), true);

  await page.locator('nav a[href="#repos"]').click();
  await page.locator('#pulls').getByRole('button', { name: 'Complete', exact: true }).click();
  assert.match(await page.locator('#pulls').textContent(), /Completed/);
  await page.locator('#slopilot-open').click();
  await page.locator('#ask-text').fill('run it');
  await page.locator('#ask-form button').click();
  const during = await report(page);
  assert.equal(during.log[0], firstLine);
  assert.equal(during.going, true);

  // Nothing was kept for later either.
  for (let runs = 0; runs < 2; runs += 1) {
    await pass(LONGEST_RUN);
    const after = await report(page);
    assert.equal(after.going, false);
    assert.equal(after.log[0], firstLine);
    assert.equal(await page.locator('#runs tr').count(), 4);
  }
});

// Cancelling.

const MOMENTS = {
  'at the start': async () => {},
  'before the approval': (page, pass) => pass(3000),
  'while the approval waits': passUntilApproval,
  'after the approval': async (page, pass) => {
    await passUntilApproval(page, pass);
    await page.locator('#gate [data-gate="yes"]').click();
  },
};
for (const [moment, reach] of Object.entries(MOMENTS)) {
  test(`criterion 54: cancelling ${moment} writes a line and ends the run within 2 seconds`, async (t) => {
    const { page, pass } = await visit(t, PIPELINES);
    const lines = await linesWritten(page);
    await page.locator('#run').click();
    await reach(page, pass);
    const before = await report(page);
    await page.locator('#cancel').click();
    const cancelled = await report(page);
    assert.ok(cancelled.log.length > before.log.length, 'a line is written');

    for (let time = 0; time < 2000; time += STEP) {
      assert.equal(await page.locator('#gate').isHidden(), true, 'no approval is asked for');
      await pass(STEP);
    }
    await assertEnded(page, FIRST_RUN, lines);
    assert.deepEqual(linesPerStage((await report(page)).log), LINES_PER_STAGE);
    assert.equal(await focused(page), 'run');
  });
}

test('criterion 54: only the cancelled run is fast, and the next one asks for approval again', async (t) => {
  const { page, pass } = await visit(t, PIPELINES);
  await page.locator('#run').click();
  await page.locator('#cancel').click();
  await pass(2000);
  await page.locator('#run').click();
  await pass(2000);
  assert.equal((await report(page)).going, true);
  await passUntilApproval(page, pass);
});

// The YAML and the environment.

for (const random of [LOWEST, 0.5, HIGHEST]) {
  test(`criterion 55: Validate removes one line at a time and says which, until the file is valid (random ${random})`, async (t) => {
    const { page } = await visit(t, PIPELINES, { random });
    const text = page.locator('#yaml-text');
    const note = page.locator('#yaml-note');
    const validate = page.locator('#yaml').getByRole('button', { name: 'Validate' });
    for (const start of [await text.inputValue(), 'always: no\n\n  never: maybe\n\n\nsometimes: yes\n']) {
      await text.fill(start);
      let lines = start.split('\n');
      while (lines.some((line) => line !== '')) {
        await validate.click();
        const said = await note.textContent();
        // None of the lines has a number in it, so the only one in the note is the line's.
        const [number, ...others] = said.match(/\d+/g).map(Number);
        assert.deepEqual(others, []);
        const gone = lines[number - 1];
        assert.notEqual(gone, '');
        assert.ok(said.includes(gone.trim()), `"${said}" quotes "${gone}"`);
        lines = lines.toSpliced(number - 1, 1);
        assert.equal(await text.inputValue(), lines.join('\n'));
      }
      await validate.click();
      assert.equal(await text.inputValue(), lines.join('\n'));
      assert.match(await note.textContent(), /\bvalid\b/i);
    }
  });
}

test('criterion 56: Roll back sets production to Rolled back', async (t) => {
  const { page } = await visit(t, PIPELINES);
  await page.locator('#rollback').click();
  assert.equal(await production(page), 'Rolled back');
});

test('criterion 56: turning production off and on gives another state after 2 seconds', async (t) => {
  const { page, pass, random } = await visit(t, PIPELINES);
  for (const value of SPREAD) {
    await random(value);
    await page.locator('#restart').click();
    assert.equal(await production(page), 'Off');
    await pass(1999);
    assert.equal(await production(page), 'Off');
    await pass(1);
    assert.notEqual(await production(page), 'Off');
  }
});

// The state of production, which stands in two places and is the same in both.
async function production(page) {
  const state = await page.locator('#prod-state').textContent();
  assert.notEqual(state, '');
  assert.equal(await page.locator('#health-prod').textContent(), state);
  return state;
}

// What every part above needs.

// Everything the page shows about the run that is going, or about the last one, at one moment.
function report(page) {
  return page.evaluate(() => {
    const element = (id) => document.getElementById(id);
    const log = element('log').textContent.split('\n');
    return {
      going: element('run').disabled,
      cancel: !element('cancel').disabled,
      gate: element('gate').checkVisibility(),
      stages: [...element('stages').children].map((stage) => stage.className),
      log,
      trigger: log[0].replace(/^.*# run \d+, /, ''),
      focus: document.activeElement.id,
    };
  });
}

const linesPerStage = (log) => STAGES.map((stage) => log.filter((line) => line.startsWith(`[${stage}] `)).length);

async function passUntilApproval(page, pass) {
  for (let time = 0; time < LONGEST_RUN; time += STEP) {
    const { gate, stages } = await report(page);
    if (gate) {
      assert.equal(stages.at(-1), 'on', 'the approval comes when the last stage starts');
      return;
    }
    assert.notEqual(stages.at(-1), 'on', 'the last stage does not start without the approval');
    await pass(STEP);
  }
  assert.fail('no approval was asked for');
}

const focused = (page) => page.evaluate(() => document.activeElement.id);

const whoYouAre = async (page) => (await page.locator('#who').textContent()).replace('You are: ', '');

async function becomeSomebodyElse(page) {
  const before = await whoYouAre(page);
  await page.locator('#who').click();
  const name = await whoYouAre(page);
  assert.notEqual(name, before);
  return name;
}
