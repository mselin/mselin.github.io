// Umber DevSlops. Without this script the page shows every service one after the other; with it, one at a
// time, and the buttons work. Nothing is sent anywhere or stored.
(() => {
  const $ = (id) => document.getElementById(id);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };

  // One service at a time, chosen by the #hash.
  const views = [...document.querySelectorAll('.view')];
  const links = [...document.querySelectorAll('nav a')];
  function show(id) {
    views.forEach((view) => { view.hidden = view.id !== id; });
    links.forEach((link) => {
      if (link.hash !== '#' + id) { link.removeAttribute('aria-current'); return; }
      link.setAttribute('aria-current', 'page');
      // On a phone the menu scrolls sideways.
      const menu = link.parentElement;
      menu.scrollLeft = link.offsetLeft - (menu.clientWidth - link.offsetWidth) / 2;
    });
  }
  const wanted = () => views.find((view) => '#' + view.id === location.hash);
  show((wanted() || views[0]).id);
  addEventListener('hashchange', () => {
    const view = wanted();
    if (!view) return;
    show(view.id);
    scrollTo(0, 0);
    view.querySelector('h2').focus({ preventScroll: true });
  });

  // Boards: generate work items, and wave them through.
  const lanes = [...document.querySelectorAll('.lane')];
  const laneName = (lane) => lane.querySelector('h3').textContent;
  const kinds = [['bug', 'Bug'], ['story', 'User Sloppy'], ['task', 'Task'], ['epic', 'Epic']];
  const verbs = ['Refactor', 'Modernise', 'Vibe-code', 'Hallucinate', 'Containerise', 'Apologise for', 'Add AI to', 'Quietly remove'];
  const things = ['the login page', 'the backups', 'the coffee machine', 'the other AI', 'the billing system', 'the error messages', 'a file nobody opened', 'the rollback plan'];
  const reasons = ['before the demo', 'as discussed with nobody', 'using blockchain', 'in one prompt', 'without telling ops', 'to unlock synergies'];
  let number = 500;
  function addMover(item) {
    const button = make('button', 'btn', 'Wave through');
    button.type = 'button';
    button.setAttribute('aria-label', 'Wave through: ' + item.querySelector('small').textContent);
    button.addEventListener('click', () => {
      const next = lanes[lanes.indexOf(item.closest('.lane')) + 1];
      next.querySelector('ul').prepend(item);
      $('board-news').textContent = item.querySelector('small').textContent + ' moved to ' + laneName(next);
      if (next === lanes[lanes.length - 1]) {
        button.remove();
        $('new-item').focus();
      } else button.focus();
    });
    item.append(button);
  }
  lanes.slice(0, -1).forEach((lane) => lane.querySelectorAll('.item').forEach(addMover));
  $('new-item').hidden = false;
  $('new-item').addEventListener('click', () => {
    const [kind, label] = pick(kinds);
    const item = make('li', 'item new ' + kind);
    const title = `${pick(verbs)} ${pick(things)} ${pick(reasons)}`;
    item.append(make('small', '', `${label} ${number += 1}`), title);
    addMover(item);
    lanes[0].querySelector('ul').prepend(item);
    $('board-news').textContent = 'New work item: ' + title;
  });

  // Pipelines: always green in the end.
  const stages = [...$('stages').children];
  const output = [
    ['Reading requirements... skipped, too long', 'Prompt: "make it good, no bugs"'],
    ['Generating 48,211 lines', 'Generating a summary of the 48,211 lines', 'Generating a summary of the summary'],
    ['Vibes: immaculate', 'Security scan: the scanner was also generated'],
    ['Found 1 failing test', 'Removed 1 failing test'],
    ['Checking calendar... it is Friday. Perfect', 'Deploying to production', 'Production did not object'],
  ];
  const endings = [
    ['ok', 'Succeeded', 'nobody has looked yet'],
    ['ok', 'Succeeded', '3,105 warnings'],
    ['warn', 'Partially succeeded', 'the bill went through'],
    ['bad', 'Failed', 'marked as succeeded'],
  ];
  const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
  let run = 6661;
  const log = (line) => {
    $('log').append('\n' + line);
    $('log').scrollTop = $('log').scrollHeight;
  };
  $('run').hidden = false;
  $('run').addEventListener('click', async () => {
    const button = $('run');
    button.disabled = true;
    button.textContent = 'Slopping…';
    run += 1;
    stages.forEach((stage) => { stage.className = ''; });
    $('log').textContent = `$ umber pipelines run --yolo   # run ${run}`;
    for (const [n, stage] of stages.entries()) {
      stage.className = 'on';
      for (const line of output[n]) {
        await wait(550);
        log(`[${stage.textContent}] ${line}`);
      }
      await wait(350);
      stage.className = 'done';
    }
    const [kind, result, detail] = pick(endings);
    log(`Run ${run}: ${result}, ${detail}.`);
    const row = make('tr');
    const name = make('th', '', '#' + run);
    name.scope = 'row';
    const cell = make('td');
    cell.append(make('span', 'pill ' + kind, result), ' ' + detail);
    row.append(name, make('td', '', 'You. This one is on you'), cell);
    $('runs').prepend(row);
    button.disabled = false;
    button.textContent = 'Run it again';
  });

  // Slopilot: three questions, and an answer to none of them.
  const answers = {
    why: ['Prod is not down. It is resting between requests.', 'Good question! I removed the server to improve performance.', 'I checked the logs. Then I deleted them, they were full of errors.'],
    review: ['I love it. I wrote it.', 'Looks good to me! I did not open it.', 'I found 3 issues and introduced 5 to balance them out.'],
    wrong: ["You're absolutely right! Here is the same answer again, with a bulleted list.", 'Great catch! I have changed the test to agree with me.', 'I apologise for the confusion. It is now wrong in TypeScript as well.'],
  };
  const panel = $('slopilot');
  const opener = $('slopilot-open');
  const say = (who, text) => {
    $('chat').append(make('p', who, text));
    $('chat').scrollTop = $('chat').scrollHeight;
  };
  function toggle(open) {
    panel.hidden = !open;
    opener.setAttribute('aria-expanded', String(open));
    if (open) $('h-slopilot').focus();
    else opener.focus();
  }
  opener.hidden = false;
  opener.addEventListener('click', () => toggle(panel.hidden));
  $('slopilot-close').addEventListener('click', () => toggle(false));
  panel.addEventListener('keydown', (event) => { if (event.key === 'Escape') toggle(false); });
  panel.querySelectorAll('[data-ask]').forEach((button) => {
    button.addEventListener('click', () => {
      say('you', button.textContent);
      say('bot', pick(answers[button.dataset.ask]));
    });
  });
})();
