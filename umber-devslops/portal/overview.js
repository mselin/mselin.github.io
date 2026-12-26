// The Overview's burndown chart: how much work was planned for each day of the sprint, and how much is
// left. What is left goes up, since every new work item adds to the last day.
//
// The numbers are in a table in the HTML, which is what a visitor without the script reads. Here the
// table is folded away under the chart and stays its source: drawChart() writes the numbers back into
// it and draws the chart from them, to the width it has just then. So it is drawn again whenever the
// Overview comes into view or the window changes.
//
// "Fix the chart" corrects the plan to match what happened.
import { $, make, reveal } from '../dom.js';
import { toast } from './toast.js';
import { whenShown } from './views.js';

export function startOverview() {
  reveal('burn-chart', 'replan');
  $('burn-table').open = false;
  whenShown('overview', drawChart);
  addEventListener('resize', () => { if (!$('overview').hidden) drawChart(); });
  $('replan').addEventListener('click', () => {
    days.forEach((d) => { d.planned = d.left; });
    drawChart();
    $('burn-note').textContent = 'The plan has been corrected to match what happened. The team is exactly on schedule.';
    toast('Chart fixed. The work is the same.');
  });
}

// More work for the last day. It shows the next time the chart is drawn.
export const grow = (points) => { days[days.length - 1].left += points; };

const days = [...$('burn-table').querySelectorAll('tbody tr')].map((tr) => ({
  tr, day: tr.cells[0].textContent, planned: Number(tr.cells[1].textContent), left: Number(tr.cells[2].textContent),
}));

const HEIGHT = 230;
// Room around the lines: numbers on the left, the lines' names on the right, the days underneath.
const EDGE = { left: 34, right: 78, top: 14, bottom: 26 };

// The day the pointer was on. The chart is drawn again while the pointer rests, so this outlives it.
let chosenDay = null;

function drawChart() {
  days.forEach(({ tr, planned, left }) => { tr.cells[1].textContent = planned; tr.cells[2].textContent = left; });
  const box = $('burn-chart');
  const scale = scaleFor(Math.max(260, box.clientWidth));
  const last = days[days.length - 1];
  const chart = svg('svg', {
    viewBox: `0 0 ${scale.width} ${HEIGHT}`, height: HEIGHT, role: 'img',
    'aria-label': `Line chart. Planned goes from ${days[0].planned} to ${last.planned} points. Left goes from ${days[0].left} to ${last.left}.`,
  });
  chart.append(...grid(scale), ...dayNames(scale), ...lines(scale), ...ends(scale));
  const tip = make('p', 'tip');
  const point = follow(chart, tip, scale);
  box.replaceChildren(chart, tip);
  point(chosenDay);
}

// Where a day and a number of points fall in a chart this wide. The grid lines are 20 points apart,
// and further apart once the work has grown past 80, so that there are never more than five of them.
function scaleFor(width) {
  const most = Math.max(...days.map((d) => Math.max(d.planned, d.left)));
  const step = Math.max(20, Math.ceil(most / 80) * 20);
  const top = step * Math.ceil(most / step);
  return {
    width, step, top,
    x: (n) => EDGE.left + n * (width - EDGE.left - EDGE.right) / (days.length - 1),
    y: (points) => HEIGHT - EDGE.bottom - points * (HEIGHT - EDGE.top - EDGE.bottom) / top,
  };
}

function grid({ width, step, top, y }) {
  const parts = [];
  for (let points = 0; points <= top; points += step) {
    parts.push(svg('line', { class: 'grid', x1: EDGE.left, x2: width - EDGE.right, y1: y(points), y2: y(points) }));
    parts.push(svg('text', { x: EDGE.left - 8, y: y(points) + 4, 'text-anchor': 'end' }, String(points)));
  }
  return parts;
}

// Every third day has its name under the chart.
const dayNames = ({ x }) => days.flatMap((d, n) => (
  n % 3 ? [] : [svg('text', { x: x(n), y: HEIGHT - 6, 'text-anchor': 'middle' }, 'Day ' + d.day)]
));

function lines({ x, y }) {
  const line = (key) => days.map((d, n) => `${n ? 'L' : 'M'}${x(n)} ${y(d[key])}`).join('');
  return [svg('path', { class: 'planned', d: line('planned') }), svg('path', { class: 'left', d: line('left') })];
}

// Where the lines end: a dot on what is left, and each line's name, or one name where the two meet.
function ends({ x, y }) {
  const last = days[days.length - 1];
  const end = x(days.length - 1);
  const same = last.planned === last.left;
  const parts = [
    svg('circle', { class: 'left', cx: end, cy: y(last.left), r: 4 }),
    svg('text', { class: 'name', x: end + 10, y: y(last.left) + 4 }, same ? 'Both' : 'Left'),
  ];
  // Two names close together would be printed over each other, so the lower one moves down.
  const lower = y(last.planned) - y(last.left) < 16 ? 18 : 4;
  if (!same) parts.push(svg('text', { class: 'name', x: end + 10, y: y(last.planned) + lower }, 'Planned'));
  return parts;
}

// The day under the pointer: a line down the chart, and that day's numbers in a sentence under it.
// Gives back the function that points at a day, or at none.
function follow(chart, tip, { x }) {
  const cross = svg('line', { class: 'cross', y1: EDGE.top, y2: HEIGHT - EDGE.bottom });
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
    point(Math.max(0, Math.min(days.length - 1, Math.round((at - EDGE.left) / (x(1) - x(0))))));
  });
  chart.addEventListener('pointerleave', () => point(null));
  return point;
}

function svg(tag, attributes, text) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attributes).forEach(([name, value]) => el.setAttribute(name, value));
  if (text) el.textContent = text;
  return el;
}
