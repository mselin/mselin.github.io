// Repos: the commits, the pull requests, and seven files that can be opened and saved.
//
// Every way in ends with a commit that the visitor did not quite make. Saving a file commits it with
// Slopilot's changes added; completing a pull request commits it and starts a pipeline; reverting a
// commit adds another. The branch chooser moves to a branch that was not chosen.
//
// The files are the made-up texts at the end of this module, kept in the page's memory and changed
// by every save.
import { $, button, make, pill, reveal, row } from '../dom.js';
import { between, pick } from './chance.js';
import { inText, thousands } from './words.js';
import { toast } from './toast.js';
import { me } from './who.js';
import { wrote } from './stats.js';
import { startRun } from './pipelines.js';

export function startRepos() {
  // The commits in the HTML are made again from here, so that each has its Revert button.
  [...$('commits').rows].reverse().forEach((tr) => {
    const [, message, author] = [...tr.cells].map((cell) => cell.textContent);
    const name = tr.cells[0].textContent;
    tr.remove();
    addCommit(message, author);
    $('commits').rows[0].cells[0].textContent = name;
  });
  dressPull($('pulls').firstElementChild, 'Pull request 1337', 'small fix');
  [...$('files').rows].forEach(openable);
  $('file-close').addEventListener('click', () => {
    $('file').hidden = true;
    fileButton(openFile.tr).focus();
  });
  $('file').addEventListener('submit', saveFile);
  reveal('branch-tools');
  $('branch').addEventListener('change', switchBranch);
}

// A new pull request, as Slopilot opens one for a work item. Gives its number back.
export function addPull(title) {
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

export const fileNames = () => Object.keys(contents);

// Commits.

const hash = () => between(0x1000000, 0xfffffff).toString(16);

function addCommit(message, author) {
  const commit = row(hash(), [message, button('Revert', 'mover', () => {
    addCommit(`Revert "${message}"`.slice(0, 200), me());
    toast(pick(['Reverted. The bug is back, but the feature is not.', 'Reverted the commit before that one instead.', 'Reverted. Agent 1 has reverted your revert on another branch.']));
  })], author);
  $('commits').prepend(commit);
}

// Pull requests.

let pullNumber = 1337;
const praise = ['“I have not read this, but I believe in it.”', '“Clean, idiomatic and mostly present.”', '“LGTM. What does LGTM mean?”', '“No notes. No context either.”'];

// Gives a pull request's card its three buttons. The card in the HTML gets them the same way as a new one.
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
      addCommit(title, me());
      toast(`${name} is merged. Both sides of every conflict were kept. A pipeline has started itself.`);
      startRun(name);
      card.querySelector('b').focus();
    }));
  card.querySelector('b').tabIndex = -1;
  card.append(actions);
}

// Files.

const swaps = [['true', 'false'], ['===', '='], ['Production ready', 'Production adjacent'], ['hunter2', '*******'], ['🚀', '🚀🚀'], ['add ', 'subtract ']];
const messages = ['fix', 'fix the fix', 'final fix', 'wip', 'You are absolutely right', 'Improve performance by removing it', 'Address feedback (ignored)'];
// The file in the editor, and its row in the table.
let openFile = null;
const fileButton = (tr) => tr.cells[0].querySelector('button');

// A file's name in the table becomes a button that opens the file in the editor.
function openable(tr) {
  const name = tr.cells[0].textContent;
  tr.cells[0].replaceChildren(button(name, 'link', () => {
    openFile = { name, tr };
    $('file-name').textContent = name;
    $('file-text').value = contents[name];
    $('file').hidden = false;
    $('file-name').focus();
  }));
}

// Saving commits the text with one thing in it swapped for another and a line from Slopilot at the end.
function saveFile(event) {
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
  tr.cells[2].textContent = 'just now, by ' + inText(me());
  addCommit(message, me());
  wrote(more);
  toast(`Committed “${message}” to main: ${changed ? 'your change' : 'nothing from you'}, and ${thousands(more)} lines from Slopilot.`);
}

// Branches.

let branch = $('branch').value;

function switchBranch() {
  const asked = $('branch').value;
  branch = pick([...$('branch').options].map((option) => option.value).filter((name) => name !== asked && name !== branch));
  $('branch').value = branch;
  toast(`${asked} has a merge conflict with itself. You are on ${branch} now.`);
}

// The files' texts, by name.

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
