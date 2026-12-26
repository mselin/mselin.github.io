// Artifacts: the packages the project depends on. Installing one brings two others along and makes
// up the one that was asked for. Removing one needs two more, until there are so many that removing
// works.
//
// The table in the page is the list of packages. Search asks for their names.
import { $, button, reveal, row } from '../dom.js';
import { between, pick } from './chance.js';
import { thousands } from './words.js';
import { wrote } from './stats.js';

export function startArtifacts() {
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
}

export const packageNames = () => [...$('packages').rows].map((tr) => tr.cells[0].textContent);

const friends = ['is-odd-ai', 'left-pad-premium', 'right-pad-community', 'crypto-miner-lite', 'leftover', 'yet-another-yaml', 'is-package', 'node-node', 'agent-for-agents', 'undefined'];
const about = ['Came along for the ride', 'Last updated in 2013, still in alpha', 'Needed by the one above', 'Has read access to everything, for telemetry'];

const note = (text) => { $('install-note').textContent = text; };

// Storage used. It grows whether a package comes or goes.
let stored = 1.9;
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
