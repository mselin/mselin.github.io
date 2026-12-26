// Who you are. Nobody checks: the button in the header signs you in as somebody else, and from then on
// that name is on your commits, your comments and your pipeline runs.
import { $, reveal } from '../dom.js';
import { pick } from './chance.js';
import { inText } from './words.js';
import { toast } from './toast.js';

// The first four are also who a new work item can be given to.
export const people = ['The human', 'Agent 1', 'Agent 2', 'Agent 3', 'Dave from accounting', 'root', 'The previous contractor'];

let name = people[0];

export const me = () => name;

export function startWho() {
  reveal('who');
  $('who').addEventListener('click', () => {
    name = pick(people.filter((other) => other !== name));
    $('who').textContent = 'You are: ' + name;
    toast(`Signed in as ${inText(name)}. No password was needed, which should worry somebody.`);
  });
}
