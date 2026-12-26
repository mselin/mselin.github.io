// The bill on the product page: two sliders, and what a month would cost at where they stand. People
// are free up to five; the agents they bring along are not. Storage is priced in tiers.
//
// The last step of the storage slider is the largest number a computer knows, because somebody else's
// price list had it too.
import { $ } from './dom.js';

export function startBill() {
  $('people').addEventListener('input', draw);
  $('storage').addEventListener('input', draw);
  draw();
  $('estimate').hidden = false;
}

// The sizes the storage slider steps through, in GiB.
const sizes = [2, 10, 100, 1000, Number.MAX_VALUE];
// A tier: the size it goes up to, and the price of a GiB within it.
const tiers = [[2, 0], [10, 2], [100, 1], [1000, 0.5], [Infinity, 0.25]];

const money = (n) => '€' + n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const huge = (n) => n.toExponential(14).replace('e', 'E');

function draw() {
  const people = Number($('people').value);
  const agents = people * 384;
  const size = sizes[$('storage').value];
  const most = size === Number.MAX_VALUE;
  const gib = (most ? huge(size) : size.toLocaleString('en-GB')) + ' GiB';
  $('people-out').textContent = people;
  $('storage-out').textContent = gib;
  $('storage').setAttribute('aria-valuetext', gib);
  $('bill').textContent = `${people} ${people === 1 ? 'person' : 'people'}: ${money(Math.max(0, people - 5) * 6.66)}. `
    + `The ${agents.toLocaleString('en-GB')} agents they brought along: ${money(agents * 6.66)} per month. `
    + `Storage: ${most ? '€' + huge(rent(size)) + ', volume discount included' : money(rent(size))}. `
    + (people > 30 ? 'At this size, we also charge for the meeting about the bill.' : 'You save €0.00 by paying yearly.');
}

function rent(size) {
  let from = 0;
  let sum = 0;
  for (const [to, price] of tiers) {
    sum += Math.max(0, Math.min(size, to) - from) * price;
    from = to;
  }
  return sum;
}
