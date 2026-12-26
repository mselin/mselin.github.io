// Search: finds everything except what was asked for. It looks through the work items, the files,
// the tests and the packages as they are at that moment, leaves out whatever matches, and shows five
// of the rest with a made-up answer above them. The results are a view of their own, #search, which
// has no link in the menu.
import { $, make, reveal } from '../dom.js';
import { between, pick } from './chance.js';
import { thousands } from './words.js';
import { arrive } from './views.js';
import { boardItems } from './boards.js';
import { fileNames } from './repos.js';
import { testNames } from './testplans.js';
import { packageNames } from './artifacts.js';

export function startSearch() {
  reveal('search-form');
  $('search-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const query = $('search-text').value.trim();
    if (!query) return;
    answer(query);
    // A second search is on #search already, and no hashchange would come.
    if (location.hash === '#search') arrive();
    else location.hash = '#search';
  });
}

// Each thing that could be found: its text, the service it is in, and that service's name.
const everything = () => [
  ...boardItems().map((item) => [`${item.name}: ${item.title}`, '#boards', 'Boards']),
  ...fileNames().map((name) => [name, '#repos', 'Repos']),
  ...testNames().map((name) => [name, '#tests', 'Test Plans']),
  ...packageNames().map((name) => [name, '#artifacts', 'Artifacts']),
];

function answer(query) {
  const all = everything();
  const matches = ([text]) => text.toLowerCase().includes(query.toLowerCase());
  const hits = all.filter(matches).length;
  const misses = all.filter((thing) => !matches(thing));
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
}
