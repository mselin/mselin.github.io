// Boards: work items in four lanes, and the dialog that opens on one of them.
//
// An item is a record with its <li> on the board. Whatever changes an item draws it again from the
// record, so the record is the truth and the board only shows it. The items in the HTML become
// records when the page starts; new ones are made up from three lists of words.
//
// Nothing here does what was asked. A dropped item bounces one lane further, the filter hides what
// it finds, a saved title is improved, and a deleted item comes back twice.
//
// Read the board first, then the dialog. Slopilot's chat makes items too, with generate().
import { $, button, make, reveal, scrollDown } from '../dom.js';
import { pick } from './chance.js';
import { count, inText } from './words.js';
import { wait } from './clock.js';
import { toast } from './toast.js';
import { me, people } from './who.js';
import { grow } from './overview.js';
import { addPull } from './repos.js';

export function startBoards() {
  document.querySelectorAll('.item').forEach((el) => {
    addItem({ kind: el.classList[1], name: el.querySelector('small').textContent, title: el.lastChild.textContent.trim(), el });
  });
  lanes.forEach(takeDrops);
  addEventListener('dragend', () => { dragged = null; });
  reveal('board-tools', 'board-hint');
  $('new-item').addEventListener('click', () => {
    const item = generate();
    toast(`${item.name} created: ${item.title}. It adds ${count(item.points, 'point')} to a sprint that ends today.`);
  });
  $('board-filter').addEventListener('input', filter);
  startDialog();
}

// A new item in the first lane, with a title made up here unless one is given. Its points are added
// to the sprint's last day.
export function generate(title = `${pick(verbs)} ${pick(things)} ${pick(reasons)}`, [kind, label] = pick(kinds)) {
  const item = addItem({ kind, name: `${label} ${number += 1}`, title }, 0);
  grow(item.points);
  return item;
}

// What Slopilot makes of a sentence it did not understand: an epic.
export const generateFrom = (text) => generate(improve(text), kinds[3]);

export const boardItems = () => items;

// The board.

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
// The item on its way between lanes, from dragstart until it is dropped or let go.
let dragged = null;

const laneOf = (item) => lanes.indexOf(item.el.closest('.lane'));
const place = (item, lane) => lanes[lane].querySelector('ul').prepend(item.el);
// Where an item lands that was aimed at a lane: one further, and from the last lane back to the first.
const bounce = (lane) => (lane === lanes.length - 1 ? 0 : lane + 1);

// Makes the record. An item from the HTML brings its <li> and stays where it is; a new one gets a lane.
function addItem({ kind, name, title, points = pick([1, 2, 3, 5, 8, 13]), who = pick(people.slice(0, 4)), el = make('li', 'item new ' + kind) }, lane) {
  const item = { kind, name, title, points, who, el, talk: [] };
  el.draggable = true;
  el.addEventListener('dragstart', (event) => { dragged = item; event.dataTransfer.setData('text/plain', name); });
  if (lane !== undefined) place(item, lane);
  items.push(item);
  drawItem(item);
  return item;
}

// The item's <li>, from its record. The focus stays on the item if it was there.
function drawItem(item) {
  const hadFocus = item.el.contains(document.activeElement);
  const parts = [make('small', '', item.name), button(item.title, 'link', () => openItem(item)), make('small', '', `${count(item.points, 'point')} · ${item.who}`)];
  if (item.pull) {
    const link = make('a', '', 'Pull request ' + item.pull);
    link.href = '#repos';
    parts.push(link);
  }
  if (laneOf(item) < lanes.length - 1) parts.push(mover(item));
  item.el.replaceChildren(...parts);
  if (hadFocus) (item.el.querySelector('.mover') || item.el.querySelector('.link')).focus();
}

// The one thing on the board that works: the button that moves an item to the next lane.
function mover(item) {
  const el = button('Wave through', 'mover', () => {
    const next = laneOf(item) + 1;
    place(item, next);
    el.focus();
    drawItem(item);
    toast(`${item.name} moved to ${laneNames[next]}. Nobody asked why.`);
  });
  el.setAttribute('aria-label', 'Wave through: ' + item.name);
  return el;
}

function takeDrops(lane, n) {
  lane.addEventListener('dragover', (event) => { if (dragged) event.preventDefault(); });
  lane.addEventListener('drop', (event) => {
    if (!dragged) return;
    event.preventDefault();
    const landed = bounce(n);
    place(dragged, landed);
    drawItem(dragged);
    toast(`You dropped ${dragged.name} in ${laneNames[n]}. It bounced to ${laneNames[landed]}.`);
    dragged = null;
  });
}

// The filter hides what it finds.
function filter() {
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
}

// The dialog: one item's title, lane, owner and points to change, a discussion under them, and two
// ways to be rid of the item. `current` is the item it was last opened on.

let current = null;

function startDialog() {
  $('item-close').addEventListener('click', closeItem);
  // However it closes, focus goes back to the item, which may have been redrawn or be gone.
  $('item-dialog').addEventListener('close', () => {
    const back = current.el.isConnected ? current.el.querySelector('.link') : $('new-item');
    back.focus();
  });
  $('item-form').addEventListener('submit', save);
  $('item-delete').addEventListener('click', remove);
  $('talk-form').addEventListener('submit', comment);
  $('item-slopilot').addEventListener('click', handOver);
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

function drawTalk() {
  $('item-talk').replaceChildren(...current.talk.map(([who, text]) => make('p', who === 'you' ? 'you' : 'bot', text)));
  scrollDown($('item-talk'));
}

// Saving changes each field that was touched into something else, and says what became of it.
function save(event) {
  event.preventDefault();
  const news = [retitle(), reassign(), repoint(), relane()].filter(Boolean);
  drawItem(current);
  closeItem();
  toast(news.length ? `Saved ${current.name}: ${news.join('; ')}.` : 'You changed nothing, so 14 files were updated.');
}

function retitle() {
  const title = $('item-title').value.trim() || 'Untitled, like most of them';
  if (title === current.title) return '';
  current.title = improve(title);
  return 'your title was improved';
}

function reassign() {
  const asked = $('item-who').value;
  if (asked === current.who) return '';
  current.who = asked === 'The human' ? 'Agent 3' : 'The human';
  return `${inText(asked)} was busy, so ${inText(current.who)} got it`;
}

function repoint() {
  const asked = Number($('item-points').value);
  if (asked === current.points) return '';
  current.points = Math.ceil(asked * 1.6) + 1;
  grow(current.points);
  return `${count(asked, 'point')} came to ${current.points} with the service fee`;
}

function relane() {
  const lane = laneNames.indexOf($('item-lane').value);
  if (lane === laneOf(current)) return '';
  const landed = bounce(lane);
  place(current, landed);
  return `${laneNames[lane]} was full, so it went to ${laneNames[landed]}`;
}

// A deleted item comes back as two copies, until the board is so full that deleting works.
function remove() {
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
}

function comment(event) {
  event.preventDefault();
  const text = $('talk-text').value.trim();
  if (!text) return;
  current.talk.push(['you', `${me()}: ${text}`], ['bot', pick([
    `Agent 2: I have summarised your comment: “${text.split(' ')[0]}”.`,
    'Agent 1: Good point. I have marked it as resolved.',
    'Agent 3: Sorry! I have opened a new item about this comment.',
    'Agent 2: Approved. I do not know what, but approved.',
  ])]);
  $('talk-text').value = '';
  drawTalk();
}

// Slopilot takes the item, and a moment later has opened a pull request and closed the item, unless
// the item was deleted in the meantime.
async function handOver() {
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
}
