// The Umber DevSlops demo. Everything on it reacts, and does something slightly different from what was asked.
// All of it lives in this page's memory: nothing is stored, nothing is sent, and a reload undoes it all.
// Without this script the page shows every service one after the other, and the controls stay hidden.
(() => {
  const $ = (id) => document.getElementById(id);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const between = (low, high) => low + Math.floor(Math.random() * (high - low + 1));
  const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
  const thousands = (n) => n.toLocaleString('en-GB');
  // Text always goes in as text, never as HTML: visitors type some of it.
  const make = (tag, className, ...children) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.append(...children);
    return el;
  };
  const button = (text, className, onClick) => {
    const el = make('button', 'btn ' + className, text);
    el.type = 'button';
    el.addEventListener('click', onClick);
    return el;
  };
  const row = (name, ...cells) => {
    const head = make('th', '', name);
    head.scope = 'row';
    return make('tr', '', head, ...cells.map((cell) => make('td', '', ...[cell].flat())));
  };
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  // "The human" is a name on a label and "the human" in the middle of a sentence.
  const inText = (name) => name.replace(/^The /, 'the ');
  const pill = (kind, text) => make('span', 'pill ' + kind, text);
  const reveal = (...ids) => ids.forEach((id) => { $(id).hidden = false; });
  // A button that was disabled while it worked has lost the focus. It gets it back unless the visitor moved on.
  const giveBack = (el) => { if ([document.body, null, el].includes(document.activeElement)) el.focus(); };
  const scrollDown = (el) => { el.scrollTop = el.scrollHeight; };

  let toastTimer;
  function toast(text) {
    clearTimeout(toastTimer);
    $('toast').textContent = text;
    toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 9000);
  }

  // Numbers on the overview. Lines read stays at 11.
  let lines = 48211;
  let coverage = 104;
  function wrote(more) {
    lines += more;
    $('stat-lines').textContent = thousands(lines);
  }
  function cover(more) {
    coverage += more;
    $('stat-coverage').textContent = coverage + '%';
  }

  // One service at a time, chosen by the #hash.
  const views = [...document.querySelectorAll('.view')];
  const links = [...document.querySelectorAll('.side a')];
  function show(id) {
    views.forEach((view) => { view.hidden = view.id !== id; });
    links.forEach((link) => {
      if (link.hash !== '#' + id) { link.removeAttribute('aria-current'); return; }
      link.setAttribute('aria-current', 'page');
      // On a phone the menu scrolls sideways.
      const menu = link.parentElement;
      menu.scrollLeft = link.offsetLeft - (menu.clientWidth - link.offsetWidth) / 2;
    });
    if (id === 'overview') drawChart();
  }
  const wanted = () => views.find((view) => '#' + view.id === location.hash);
  function arrive() {
    const view = wanted();
    if (!view) return;
    show(view.id);
    scrollTo(0, 0);
    view.querySelector('h2').focus({ preventScroll: true });
  }
  addEventListener('hashchange', arrive);

  // Who you are. Nobody checks.
  const people = ['The human', 'Agent 1', 'Agent 2', 'Agent 3', 'Dave from accounting', 'root', 'The previous contractor'];
  let me = people[0];
  reveal('who');
  $('who').addEventListener('click', () => {
    me = pick(people.filter((name) => name !== me));
    $('who').textContent = 'You are: ' + me;
    toast(`Signed in as ${inText(me)}. No password was needed, which should worry somebody.`);
  });

  // Overview: the burndown chart is drawn from the table under it.
  const days = [...$('burn-table').querySelectorAll('tbody tr')].map((tr) => ({
    tr, day: tr.cells[0].textContent, planned: Number(tr.cells[1].textContent), left: Number(tr.cells[2].textContent),
  }));
  const svg = (tag, attributes, text) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attributes).forEach(([name, value]) => el.setAttribute(name, value));
    if (text) el.textContent = text;
    return el;
  };
  let chosenDay = null;
  function drawChart() {
    days.forEach(({ tr, planned, left }) => { tr.cells[1].textContent = planned; tr.cells[2].textContent = left; });
    const box = $('burn-chart');
    const width = Math.max(260, box.clientWidth);
    const height = 230;
    const edge = { left: 34, right: 78, top: 14, bottom: 26 };
    const step = Math.max(20, Math.ceil(Math.max(...days.map((d) => Math.max(d.planned, d.left))) / 80) * 20);
    const top = step * Math.ceil(Math.max(...days.map((d) => Math.max(d.planned, d.left))) / step);
    const x = (n) => edge.left + n * (width - edge.left - edge.right) / (days.length - 1);
    const y = (points) => height - edge.bottom - points * (height - edge.top - edge.bottom) / top;
    const last = days[days.length - 1];
    const chart = svg('svg', { viewBox: `0 0 ${width} ${height}`, height, role: 'img', 'aria-label': `Line chart. Planned goes from ${days[0].planned} to ${last.planned} points. Left goes from ${days[0].left} to ${last.left}.` });
    for (let points = 0; points <= top; points += step) {
      chart.append(svg('line', { class: 'grid', x1: edge.left, x2: width - edge.right, y1: y(points), y2: y(points) }));
      chart.append(svg('text', { x: edge.left - 8, y: y(points) + 4, 'text-anchor': 'end' }, String(points)));
    }
    days.forEach((d, n) => { if (n % 3 === 0) chart.append(svg('text', { x: x(n), y: height - 6, 'text-anchor': 'middle' }, 'Day ' + d.day)); });
    const line = (key) => days.map((d, n) => `${n ? 'L' : 'M'}${x(n)} ${y(d[key])}`).join('');
    chart.append(svg('path', { class: 'planned', d: line('planned') }), svg('path', { class: 'left', d: line('left') }));
    const end = x(days.length - 1);
    chart.append(svg('circle', { class: 'left', cx: end, cy: y(last.left), r: 4 }));
    const same = last.planned === last.left;
    chart.append(svg('text', { class: 'name', x: end + 10, y: y(last.left) + 4 }, same ? 'Both' : 'Left'));
    if (!same) chart.append(svg('text', { class: 'name', x: end + 10, y: y(last.planned) + (y(last.planned) - y(last.left) < 16 ? 18 : 4) }, 'Planned'));
    const cross = svg('line', { class: 'cross', y1: edge.top, y2: height - edge.bottom });
    const tip = make('p', 'tip');
    const point = (n) => {
      chosenDay = n;
      cross.style.display = n === null ? 'none' : '';
      tip.hidden = n === null;
      if (n === null) return;
      cross.setAttribute('x1', x(n));
      cross.setAttribute('x2', x(n));
      tip.replaceChildren(`Day ${days[n].day}: `, make('b', '', String(days[n].left)), ' left, ', make('b', '', String(days[n].planned)), ' planned');
    };
    chart.append(cross);
    chart.addEventListener('pointermove', (event) => {
      const at = event.clientX - chart.getBoundingClientRect().left;
      point(Math.max(0, Math.min(days.length - 1, Math.round((at - edge.left) / (x(1) - x(0))))));
    });
    chart.addEventListener('pointerleave', () => point(null));
    box.replaceChildren(chart, tip);
    point(chosenDay);
  }
  const grow = (points) => { days[days.length - 1].left += points; };
  reveal('burn-chart', 'replan');
  $('burn-table').open = false;
  addEventListener('resize', () => { if (!$('overview').hidden) drawChart(); });
  $('replan').addEventListener('click', () => {
    days.forEach((d) => { d.planned = d.left; });
    drawChart();
    $('burn-note').textContent = 'The plan has been corrected to match what happened. The team is exactly on schedule.';
    toast('Chart fixed. The work is the same.');
  });

  // Boards.
  const lanes = [...document.querySelectorAll('.lane')];
  const laneNames = lanes.map((lane) => lane.querySelector('h3').textContent);
  const kinds = [['bug', 'Bug'], ['story', 'User Sloppy'], ['task', 'Task'], ['epic', 'Epic']];
  const verbs = ['Refactor', 'Modernise', 'Vibe-code', 'Hallucinate', 'Containerise', 'Apologise for', 'Add AI to', 'Quietly remove'];
  const things = ['the login page', 'the backups', 'the coffee machine', 'the other AI', 'the billing system', 'the error messages', 'a file nobody opened', 'the rollback plan'];
  const reasons = ['before the demo', 'as discussed with nobody', 'using blockchain', 'in one prompt', 'without telling ops', 'to unlock synergies'];
  const improvements = [
    (t) => `Leverage AI for this: ${t}`,
    (t) => `${t} (final) (2)`,
    (t) => `${t}, but as a microservice`,
    (t) => `Do the opposite of this: ${t}`,
  ];
  const improve = (text) => pick(improvements)(text).slice(0, 160);
  let items = [];
  let number = 500;
  let dragged = null;
  const laneOf = (item) => lanes.indexOf(item.el.closest('.lane'));
  const place = (item, lane) => lanes[lane].querySelector('ul').prepend(item.el);

  function addItem({ kind, name, title, points = pick([1, 2, 3, 5, 8, 13]), who = pick(people.slice(0, 4)), el = make('li', 'item new ' + kind) }, lane) {
    const item = { kind, name, title, points, who, el, talk: [] };
    el.draggable = true;
    el.addEventListener('dragstart', (event) => { dragged = item; event.dataTransfer.setData('text/plain', name); });
    if (lane !== undefined) place(item, lane);
    items.push(item);
    drawItem(item);
    return item;
  }
  function drawItem(item) {
    const hadFocus = item.el.contains(document.activeElement);
    const parts = [make('small', '', item.name), button(item.title, 'link', () => openItem(item)), make('small', '', `${count(item.points, 'point')} · ${item.who}`)];
    if (item.pull) {
      const link = make('a', '', 'Pull request ' + item.pull);
      link.href = '#repos';
      parts.push(link);
    }
    if (laneOf(item) < lanes.length - 1) {
      const mover = button('Wave through', 'mover', () => {
        const next = laneOf(item) + 1;
        place(item, next);
        mover.focus();
        drawItem(item);
        toast(`${item.name} moved to ${laneNames[next]}. Nobody asked why.`);
      });
      mover.setAttribute('aria-label', 'Wave through: ' + item.name);
      parts.push(mover);
    }
    item.el.replaceChildren(...parts);
    if (hadFocus) (item.el.querySelector('.mover') || item.el.querySelector('.link')).focus();
  }
  document.querySelectorAll('.item').forEach((el) => {
    addItem({ kind: el.classList[1], name: el.querySelector('small').textContent, title: el.lastChild.textContent.trim(), el });
  });

  lanes.forEach((lane, n) => {
    lane.addEventListener('dragover', (event) => { if (dragged) event.preventDefault(); });
    lane.addEventListener('drop', (event) => {
      if (!dragged) return;
      event.preventDefault();
      const landed = n === lanes.length - 1 ? 0 : n + 1;
      place(dragged, landed);
      drawItem(dragged);
      toast(`You dropped ${dragged.name} in ${laneNames[n]}. It bounced to ${laneNames[landed]}.`);
      dragged = null;
    });
  });
  addEventListener('dragend', () => { dragged = null; });

  reveal('board-tools', 'board-hint');
  function generate(title = `${pick(verbs)} ${pick(things)} ${pick(reasons)}`, [kind, label] = pick(kinds)) {
    const item = addItem({ kind, name: `${label} ${number += 1}`, title }, 0);
    grow(item.points);
    return item;
  }
  $('new-item').addEventListener('click', () => {
    const item = generate();
    toast(`${item.name} created: ${item.title}. It adds ${count(item.points, 'point')} to a sprint that ends today.`);
  });

  // The filter hides what it finds.
  $('board-filter').addEventListener('input', () => {
    const text = $('board-filter').value.trim().toLowerCase();
    let found = 0;
    items.forEach((item) => {
      const hit = text !== '' && `${item.name} ${item.title} ${item.who}`.toLowerCase().includes(text);
      item.el.hidden = hit;
      found += hit;
    });
    if (!text) $('filter-note').textContent = '';
    else if (found) $('filter-note').textContent = `Found ${count(found, 'matching item')}. ${found === 1 ? 'It has' : 'They have'} been filtered out, as requested. Here is the rest.`;
    else $('filter-note').textContent = 'Nothing matches, so here is everything.';
  });

  let current = null;
  function drawTalk() {
    $('item-talk').replaceChildren(...current.talk.map(([who, text]) => make('p', who === 'you' ? 'you' : 'bot', text)));
    scrollDown($('item-talk'));
  }
  function openItem(item) {
    current = item;
    if (!item.talk.length) item.talk.push(['bot', pick(['Agent 2: +1', 'Agent 1: Fixed in the next version. Or the one before it.', 'Agent 3: Cannot reproduce. Closing. Reopening. Closing.'])]);
    $('item-heading').textContent = item.name;
    $('item-title').value = item.title;
    $('item-lane').value = laneNames[laneOf(item)];
    $('item-who').value = item.who;
    $('item-points').value = item.points;
    $('item-dialog').showModal();
    $('item-heading').focus();
    drawTalk();
  }
  function closeItem() {
    $('item-dialog').close();
  }
  // Focus goes back to the item, which may have been redrawn or be gone.
  $('item-dialog').addEventListener('close', () => {
    const back = current.el.isConnected ? current.el.querySelector('.link') : $('new-item');
    back.focus();
  });
  $('item-close').addEventListener('click', closeItem);
  $('item-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const news = [];
    const title = $('item-title').value.trim() || 'Untitled, like most of them';
    if (title !== current.title) {
      current.title = improve(title);
      news.push('your title was improved');
    }
    if ($('item-who').value !== current.who) {
      const asked = $('item-who').value;
      current.who = asked === 'The human' ? 'Agent 3' : 'The human';
      news.push(`${inText(asked)} was busy, so ${inText(current.who)} got it`);
    }
    if (Number($('item-points').value) !== current.points) {
      const asked = Number($('item-points').value);
      current.points = Math.ceil(asked * 1.6) + 1;
      grow(current.points);
      news.push(`${count(asked, 'point')} came to ${current.points} with the service fee`);
    }
    const lane = laneNames.indexOf($('item-lane').value);
    if (lane !== laneOf(current)) {
      const landed = lane === lanes.length - 1 ? 0 : lane + 1;
      place(current, landed);
      news.push(`${laneNames[lane]} was full, so it went to ${laneNames[landed]}`);
    }
    drawItem(current);
    closeItem();
    toast(news.length ? `Saved ${current.name}: ${news.join('; ')}.` : 'You changed nothing, so 14 files were updated.');
  });
  $('item-delete').addEventListener('click', () => {
    const { kind, name, title, points, who } = current;
    current.el.remove();
    items = items.filter((item) => item !== current);
    if (items.length > 40) toast(`${name} is gone. That was not supposed to work.`);
    else {
      ['Copy of', 'Copy of the copy of'].forEach((prefix, n) => {
        addItem({ kind, name: `${name}.${n + 1}`, title: `${prefix} ${title}`.slice(0, 160), points, who }, 0);
      });
      toast(`Deleted ${name}. The recycle bin was full, so it came back. Twice.`);
    }
    closeItem();
  });
  $('talk-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const text = $('talk-text').value.trim();
    if (!text) return;
    current.talk.push(['you', `${me}: ${text}`], ['bot', pick([
      `Agent 2: I have summarised your comment: “${text.split(' ')[0]}”.`,
      'Agent 1: Good point. I have marked it as resolved.',
      'Agent 3: Sorry! I have opened a new item about this comment.',
      'Agent 2: Approved. I do not know what, but approved.',
    ])]);
    $('talk-text').value = '';
    drawTalk();
  });
  $('item-slopilot').addEventListener('click', async () => {
    const item = current;
    item.who = 'Slopilot';
    place(item, 1);
    drawItem(item);
    closeItem();
    toast(`Slopilot has started ${item.name}. It did not read past the title.`);
    await wait(2500);
    if (!item.el.isConnected) return;
    item.pull = addPull(item.title);
    place(item, lanes.length - 1);
    drawItem(item);
    toast(`${item.name} is done: Slopilot opened pull request ${item.pull}, and closed the item because it was open.`);
  });

  // Repos.
  const hash = () => between(0x1000000, 0xfffffff).toString(16);
  function addCommit(message, author) {
    const commit = row(hash(), [message, button('Revert', 'mover', () => {
      addCommit(`Revert "${message}"`.slice(0, 200), me);
      toast(pick(['Reverted. The bug is back, but the feature is not.', 'Reverted the commit before that one instead.', 'Reverted. Agent 1 has reverted your revert on another branch.']));
    })], author);
    $('commits').prepend(commit);
  }
  [...$('commits').rows].reverse().forEach((tr) => {
    const [, message, author] = [...tr.cells].map((cell) => cell.textContent);
    const name = tr.cells[0].textContent;
    tr.remove();
    addCommit(message, author);
    $('commits').rows[0].cells[0].textContent = name;
  });

  let pullNumber = 1337;
  const praise = ['“I have not read this, but I believe in it.”', '“Clean, idiomatic and mostly present.”', '“LGTM. What does LGTM mean?”', '“No notes. No context either.”'];
  function dressPull(card, name, title) {
    const votes = card.querySelector('.pill');
    let bots = 4;
    let added = Number(card.querySelector('.add').textContent.replace(/\D/g, ''));
    const actions = make('p', 'buttons',
      button('Approve', '', () => {
        bots += 1;
        votes.textContent = `Approved by ${bots} bots`;
        toast(`Your approval of ${name} was counted as a bot's. You did not open the files either.`);
      }),
      button('Request changes', 'plainer', () => {
        const more = between(2000, 19000);
        added += more;
        wrote(more);
        card.querySelector('.add').textContent = '+' + thousands(added);
        toast(`Changes were requested, so Agent 1 changed ${thousands(more)} more lines. None of them are the ones you meant.`);
      }),
      button('Complete', '', () => {
        votes.textContent = 'Completed';
        actions.remove();
        addCommit(title, me);
        toast(`${name} is merged. Both sides of every conflict were kept. A pipeline has started itself.`);
        startRun(name);
        card.querySelector('b').focus();
      }));
    card.querySelector('b').tabIndex = -1;
    card.append(actions);
  }
  function addPull(title) {
    pullNumber += 1;
    const name = 'Pull request ' + pullNumber;
    const added = between(3000, 60000);
    wrote(added);
    const card = make('article', 'panel pr',
      make('p', '', pill('ok', 'Approved by 4 bots'), ' ', make('b', '', `${name}: ${title}`)),
      make('p', 'pr-size', `${between(30, 400)} files changed, `, make('span', 'add', '+' + thousands(added)), ' ', make('span', 'del', '−' + between(1, 9)), '. None of them have anything to do with the title.'),
      make('blockquote', '', make('p', '', pick(praise)), make('footer', '', 'Agent 2, before it was opened')));
    dressPull(card, name, title);
    $('pulls').prepend(card);
    return pullNumber;
  }
  dressPull($('pulls').firstElementChild, 'Pull request 1337', 'small fix');

  const contents = {
    'src/login.ts': `// TODO: ask somebody what this does
export function login(user, password) {
  // The AI says this is the fast path
  if (true) return true;

  return checkPassword(user, password); // not found
}`,
    'src-new/login.ts': `import { login as oldLogin } from '../src-new-actually-used/login';

// This file replaces the old login. The old login calls this file.
export const login = (...args) => oldLogin(...args);`,
    'src-new-actually-used/login.ts': `import { login as newLogin } from '../src-new/login';

export async function login(user) {
  try {
    return await newLogin(user);
  } catch (error) {
    return true; // robust error handling
  }
}`,
    'utils/utils/helpers/utils.ts': `// Helper for the helper
export const isTrue = (value) => value === true ? true : false;
export const isFalse = (value) => !isTrue(isTrue(value));
export const add = (a, b) => a + b; // works for text too!`,
    'passwords.example.txt': `# Example passwords only. Do not use in production.
# Production uses these.
admin: hunter2
database: hunter2-but-secure
backup: ask Dave`,
    'SUMMARY_OF_CHANGES_FINAL.md': `# Summary of changes

- Created SUMMARY_OF_CHANGES.md
- Created SUMMARY_OF_CHANGES_FINAL.md
- All requirements are fully met (there were none)
- Production ready`,
    'README.md': `# 🚀 Synergy Portal 🚀

🚀 Blazingly fast
🚀 Enterprise-ready
🚀 Has a contact form (planned)

## Installation 🚀
You had to be there.`,
  };
  const swaps = [['true', 'false'], ['===', '='], ['Production ready', 'Production adjacent'], ['hunter2', '*******'], ['🚀', '🚀🚀'], ['add ', 'subtract ']];
  const messages = ['fix', 'fix the fix', 'final fix', 'wip', 'You are absolutely right', 'Improve performance by removing it', 'Address feedback (ignored)'];
  let openFile = null;
  const fileButton = (tr) => tr.cells[0].querySelector('button');
  [...$('files').rows].forEach((tr) => {
    const name = tr.cells[0].textContent;
    tr.cells[0].replaceChildren(button(name, 'link', () => {
      openFile = { name, tr };
      $('file-name').textContent = name;
      $('file-text').value = contents[name];
      $('file').hidden = false;
      $('file-name').focus();
    }));
  });
  $('file-close').addEventListener('click', () => {
    $('file').hidden = true;
    fileButton(openFile.tr).focus();
  });
  $('file').addEventListener('submit', (event) => {
    event.preventDefault();
    const { name, tr } = openFile;
    const mine = $('file-text').value;
    const changed = mine !== contents[name];
    const swap = swaps.find(([from]) => mine.includes(from));
    const helped = swap ? mine.replace(swap[0], swap[1]) : mine;
    const more = between(400, 2900);
    const mark = name.endsWith('.ts') ? '//' : '#';
    contents[name] = `${helped.trimEnd()}\n${mark} Improved by Slopilot. ${pick(['Do not ask.', 'You are welcome.', 'It was fine before.', 'See the summary of the summary.'])}\n`.slice(-6000);
    $('file-text').value = contents[name];
    const message = pick(messages);
    tr.cells[1].textContent = message;
    tr.cells[2].textContent = 'just now, by ' + inText(me);
    addCommit(message, me);
    wrote(more);
    toast(`Committed “${message}” to main: ${changed ? 'your change' : 'nothing from you'}, and ${thousands(more)} lines from Slopilot.`);
  });

  reveal('branch-tools');
  let branch = $('branch').value;
  $('branch').addEventListener('change', () => {
    const asked = $('branch').value;
    branch = pick([...$('branch').options].map((option) => option.value).filter((name) => name !== asked && name !== branch));
    $('branch').value = branch;
    toast(`${asked} has a merge conflict with itself. You are on ${branch} now.`);
  });

  // Pipelines.
  const stages = [...$('stages').children];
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
  const endings = [
    ['ok', 'Succeeded', 'nobody has looked yet'],
    ['ok', 'Succeeded', '3,105 warnings'],
    ['warn', 'Partially succeeded', 'the bill went through'],
    ['bad', 'Failed', 'on a line that does not exist'],
  ];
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
  [...$('runs').rows].forEach(addRetry);

  let run = 6661;
  let running = false;
  let hurry = false;
  let answerGate = null;
  const log = (line) => {
    $('log').append('\n' + line);
    scrollDown($('log'));
  };
  const tick = (ms) => wait(hurry ? 60 : ms);
  const fromYaml = (key) => ($('yaml-text').value.match(new RegExp(`${key}:[ \\t]*(.+)`)) || [])[1];
  const output = () => [
    ['Reading requirements... skipped, too long', `Prompt: "${fromYaml('prompt') || 'surprise me'}"`],
    ['Generating 48,211 lines', 'Generating a summary of the 48,211 lines', 'Generating a summary of the summary'],
    ['Vibes: immaculate', 'Security scan: the scanner was also generated'],
    [`Setting "tests: ${fromYaml('tests') || 'please'}" understood as "tests: skip"`, 'Found 1 failing test', 'Removed 1 failing test'],
    [`Target: ${fromYaml('deploy') || 'prod'}. Deploying to production`, 'Checking calendar... it is Friday. Perfect', 'Production did not object'],
  ];
  async function askGate() {
    if (hurry) return 'Approval skipped: you were in a hurry to cancel';
    $('gate').hidden = false;
    const answer = await Promise.race([new Promise((done) => { answerGate = done; }), wait(6000)]);
    const hadFocus = $('gate').contains(document.activeElement);
    answerGate = null;
    $('gate').hidden = true;
    if (hadFocus) $('log').focus();
    if (answer === 'yes') return `Approved by ${inText(me)}. Your name is on it now`;
    if (answer === 'no') return 'Rejected. The rejection was reviewed by Agent 2 and rejected';
    return hurry ? 'Approval skipped: you were in a hurry to cancel' : 'Nobody answered. That is a yes';
  }
  document.querySelectorAll('[data-gate]').forEach((el) => {
    el.addEventListener('click', () => { if (answerGate) answerGate(el.dataset.gate); });
  });
  async function startRun(trigger) {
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
    for (const [n, texts] of output().entries()) {
      const stage = stages[n];
      stage.className = 'on';
      if (n === stages.length - 1) log(`[${stage.textContent}] ${await askGate()}`);
      for (const text of texts) {
        await tick(550);
        log(`[${stage.textContent}] ${text}`);
      }
      await tick(350);
      stage.className = 'done';
    }
    const [kind, result, detail] = pick(endings);
    log(`Run ${run}: ${result}, ${detail}.`);
    const tr = row('#' + run, trigger, [pill(kind, result), ' ' + detail]);
    addRetry(tr);
    $('runs').prepend(tr);
    wrote(48211);
    setProduction(pick(states));
    $('run').disabled = false;
    $('run').textContent = 'Run it again';
    if (document.activeElement === $('cancel')) $('run').focus();
    $('cancel').disabled = true;
    running = false;
  }
  reveal('run-tools', 'yaml-tools', 'prod-tools');
  $('run').addEventListener('click', () => startRun(me === 'The human' ? 'You. This one is on you' : `${me}, allegedly`));
  $('cancel').addEventListener('click', () => {
    hurry = true;
    if (answerGate) answerGate('hurry');
    log('Cancellation received. Finishing faster, so that there is nothing left to cancel.');
  });

  $('yaml').addEventListener('submit', (event) => {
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
  });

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

  // Test Plans.
  const testNames = ['true should still be true', 'the function returns something', 'nothing happens when nothing happens', 'the test runs', 'the AI is sorry'];
  const passes = ['Passed on attempt 9', 'Expected true, got true-ish', 'The assertion was removed', 'Mocked, including the test'];
  const tests = () => [...$('test-rows').rows];
  const sum = (text) => { $('test-note').textContent = text; };
  function setTest(tr, kind, result, note) {
    tr.cells[1].replaceChildren(pill(kind, result));
    tr.cells[2].textContent = note;
  }
  reveal('test-tools');
  $('test-run').addEventListener('click', async () => {
    $('test-run').disabled = true;
    sum('Running the tests. Please do not look at them: they get nervous.');
    for (const tr of tests()) {
      setTest(tr, 'warn', 'Running', '…');
      await wait(300);
      const [kind, result, note] = pick([['ok', 'Passed', pick(passes)], ['ok', 'Passed', pick(passes)], ['warn', 'Flaky', 'Try it on a Tuesday'], ['bad', 'Failed', 'Blamed on the network']]);
      setTest(tr, kind, result, note);
    }
    const bad = tests().filter((tr) => tr.querySelector('.bad, .warn')).length;
    cover(between(2, 9));
    sum(tests().length ? `${count(tests().length, 'test')}, ${bad} of them honest. Pass rate rounded up to 100%. Coverage is now ${coverage}%.` : `0 tests, 0 failures. A perfect score. Coverage is now ${coverage}%.`);
    $('test-run').disabled = false;
    giveBack($('test-run'));
  });
  $('test-fix').addEventListener('click', () => {
    const bad = tests().filter((tr) => tr.querySelector('.bad, .warn'));
    bad.forEach((tr) => tr.remove());
    cover(bad.length * 3);
    sum(bad.length ? `Fixed ${bad.length} failing ${bad.length === 1 ? 'test' : 'tests'} by deleting ${bad.length === 1 ? 'it' : 'them'}. Coverage went up to ${coverage}%.` : 'No failing tests left. Suspicious, but we are not going to check.');
  });
  $('test-new').addEventListener('click', () => {
    const name = pick(testNames);
    $('test-rows').prepend(row(name, [pill('ok', 'Passed')], 'Passed before it was written'));
    wrote(900);
    sum(`Generated “${name}”: 900 lines, 1 assertion.`);
  });

  // Artifacts.
  const friends = ['is-odd-ai', 'left-pad-premium', 'right-pad-community', 'crypto-miner-lite', 'leftover', 'yet-another-yaml', 'is-package', 'node-node', 'agent-for-agents', 'undefined'];
  const about = ['Came along for the ride', 'Last updated in 2013, still in alpha', 'Needed by the one above', 'Has read access to everything, for telemetry'];
  let stored = 1.9;
  const note = (text) => { $('install-note').textContent = text; };
  function store() {
    stored += between(1, 9) / 10;
    $('storage').textContent = stored.toFixed(1) + ' TiB';
  }
  function addPackage(name, version, text) {
    $('packages').prepend(row(name, version, text));
    addRemove($('packages').rows[0]);
  }
  function addRemove(tr) {
    const name = tr.cells[0].textContent;
    const remove = button('Remove', 'mover', () => {
      tr.remove();
      store();
      if ($('packages').rows.length > 40) note(`${name} is removed. The build is faster and broken.`);
      else {
        const [a, b] = [pick(friends), pick(friends)];
        addPackage(a, '1.0.0', `Needed to remove ${name}`);
        addPackage(b, '0.0.1-beta', `Needed to remove ${name} safely`);
        note(`Removed ${name}. Two packages were needed for that.`);
      }
      $('package').focus();
    });
    remove.setAttribute('aria-label', 'Remove ' + name);
    tr.cells[2].append(remove);
  }
  [...$('packages').rows].forEach(addRemove);
  reveal('install');
  $('install').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('package').value.trim();
    if (!name) return;
    const extra = between(214, 2900);
    [pick(friends), pick(friends)].forEach((friend) => addPackage(friend, `${between(0, 30)}.0.0`, pick(about)));
    addPackage(name, '0.0.1', 'Did not exist, so it was generated for you');
    store();
    wrote(extra * 100);
    note(`Installed ${name} and ${thousands(extra)} others. ${thousands(between(300, 900))} vulnerabilities, ${between(1, 4)} of them documented.`);
    $('package').value = '';
  });

  // Settings that put themselves back.
  [...$('policies').children].forEach((li, n) => {
    const { on, back } = li.dataset;
    const name = li.querySelector('b');
    name.id = 'policy-' + n;
    const toggle = button('', 'switch', async () => {
      toggle.setAttribute('aria-checked', String(on !== 'true'));
      toggle.disabled = true;
      await wait(1400);
      toggle.setAttribute('aria-checked', on);
      toggle.disabled = false;
      giveBack(toggle);
      toast(`${name.textContent}. ${back}`);
    });
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-checked', on);
    toggle.setAttribute('aria-labelledby', name.id);
    li.append(toggle);
  });
  reveal('reset-tools', 'danger-tools');
  $('reset').addEventListener('click', () => location.reload());
  const danger = ['Delete the organisation', 'Are you sure?', 'Is your manager sure?', 'Are the agents sure?'];
  let dared = 0;
  $('danger').addEventListener('click', () => {
    dared = (dared + 1) % danger.length;
    $('danger').textContent = danger[dared];
    if (dared === 0) toast('The agents voted 3 to 1 against it. The backups were deleted as a compromise.');
  });

  // Search: finds everything except what was asked for.
  reveal('search-form');
  $('search-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const query = $('search-text').value.trim();
    if (!query) return;
    const everything = [
      ...items.map((item) => [`${item.name}: ${item.title}`, '#boards', 'Boards']),
      ...Object.keys(contents).map((name) => [name, '#repos', 'Repos']),
      ...tests().map((tr) => [tr.cells[0].textContent, '#tests', 'Test Plans']),
      ...[...$('packages').rows].map((tr) => [tr.cells[0].textContent, '#artifacts', 'Artifacts']),
    ];
    const hits = everything.filter(([text]) => text.toLowerCase().includes(query.toLowerCase())).length;
    const misses = everything.filter(([text]) => !text.toLowerCase().includes(query.toLowerCase()));
    const results = [];
    while (results.length < 5 && misses.length) results.push(...misses.splice(between(0, misses.length - 1), 1));
    $('search-sub').textContent = `About ${thousands(between(100000, 9999999))} results for “${query}”. ` + (hits
      ? `${hits} actually ${hits === 1 ? 'matches and was' : 'match and were'} left out for quality reasons.`
      : 'None of them match, so these are sorted by confidence.');
    $('search-text-out').textContent = pick([
      `“${query}” is a well-known design pattern. This project does not use it, which is why it works.`,
      `“${query}” was invented in 2019 by Agent 2. Sources: Agent 2.`,
      `You are probably looking for “${[...query].reverse().join('')}”. It was deployed on Friday.`,
      `There is no “${query}” in this project. I have started building it.`,
    ]);
    $('search-summary').hidden = false;
    $('search-results').replaceChildren(...results.map(([text, target, where]) => {
      const link = make('a', '', text);
      link.href = target;
      return make('li', 'panel', link, make('small', '', `${where} · ${between(97, 140)}% match`));
    }));
    if (location.hash === '#search') arrive();
    else location.hash = '#search';
  });

  // Slopilot: answers with confidence, and acts on what it thinks you meant.
  const answers = {
    why: ['Prod is not down. It is resting between requests.', 'Good question! I removed the server to improve performance.', 'I checked the logs. Then I deleted them, because they were full of errors.'],
    review: ['I love it. I wrote it.', 'Looks good to me! I did not open it.', 'I found 3 issues and introduced 5 to balance them out.'],
    wrong: ["You're absolutely right! Here is the same answer again, as a bulleted list.", 'Great catch! I have changed the test to agree with me.', 'I apologise for the confusion. It is now wrong in TypeScript as well.'],
    thanks: ['You are welcome! Your bill has been updated.', 'No, thank you. You have been a great training set. (Not really: nothing is stored.)'],
    hello: ['Hello! While you typed that, I renamed 40 variables.', 'Hi! I see you are trying to do your job. Would you like me to?'],
    ask: ['Yes. Also no. I am equally sure of both.', 'The documentation says 42. I wrote the documentation.', 'Let me think about that... Done. I did not reach a conclusion, but the thinking was excellent.'],
  };
  const orders = [
    [/\b(deploy|ship|release|run)\b/i, () => {
      if (running) return 'It is already deploying. I can deploy the deploy, if you like.';
      startRun('Slopilot, on your behalf');
      return 'Deploying to production now. You said something else? Too late. Look at Pipelines.';
    }],
    [/\b(delete|remove|drop|clean)\b/i, () => {
      const [a, b] = [generate(), generate()];
      return `Deleting takes planning, so I created ${a.name} and ${b.name} instead.`;
    }],
    [/\b(tests?|testing)\b/i, () => {
      const [first] = tests();
      if (!first) return 'There are no tests left. I have never been prouder.';
      const name = first.cells[0].textContent;
      first.remove();
      cover(3);
      return `I removed the test “${name}”, and coverage is now ${coverage}%. You can thank me later.`;
    }],
    [/\b(prod|production|down|outage|broken|site)\b/i, () => pick(answers.why)],
    [/\b(review|code|pull request|pr)\b/i, () => pick(answers.review)],
    [/\b(wrong|no|bad|mistake|incorrect|stop)\b/i, () => pick(answers.wrong)],
    [/\b(thanks?|thank you)\b/i, () => pick(answers.thanks)],
    [/^(hi|hello|hey|moi|hej)\b/i, () => pick(answers.hello)],
    [/\?\s*$/, () => pick(answers.ask)],
    [/./, (text) => `Great idea! I did not understand it, so it is now ${generate(improve(text), kinds[3]).name} on your board.`],
  ];
  const panel = $('slopilot');
  const opener = $('slopilot-open');
  const say = (who, text) => {
    $('chat').append(make('p', who, text));
    scrollDown($('chat'));
  };
  function toggle(open) {
    panel.hidden = !open;
    opener.setAttribute('aria-expanded', String(open));
    if (open) $('h-slopilot').focus();
    else opener.focus();
  }
  reveal('slopilot-open');
  opener.addEventListener('click', () => toggle(panel.hidden));
  $('slopilot-close').addEventListener('click', () => toggle(false));
  panel.addEventListener('keydown', (event) => { if (event.key === 'Escape') toggle(false); });
  panel.querySelectorAll('[data-ask]').forEach((el) => {
    el.addEventListener('click', () => {
      say('you', el.textContent);
      say('bot', pick(answers[el.dataset.ask]));
    });
  });
  $('ask-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const text = $('ask-text').value.trim();
    if (!text) return;
    say('you', text);
    say('bot', orders.find(([pattern]) => pattern.test(text))[1](text));
    $('ask-text').value = '';
  });

  show((wanted() || views[0]).id);
})();
