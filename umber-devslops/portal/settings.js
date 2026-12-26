// Settings that put themselves back. Each policy in the list gets a switch, which gives way for a
// moment and then returns to where it was, with the reason the policy's own HTML carries. Under them:
// the button that reloads the page, which is the only thing here that undoes anything, and the one
// that asks three more times before it does not delete the organisation.
import { $, button, giveBack, reveal } from '../dom.js';
import { wait } from './clock.js';
import { toast } from './toast.js';

export function startSettings() {
  [...$('policies').children].forEach(addSwitch);
  reveal('reset-tools', 'danger-tools');
  $('reset').addEventListener('click', () => location.reload());
  $('danger').addEventListener('click', () => {
    dared = (dared + 1) % danger.length;
    $('danger').textContent = danger[dared];
    if (dared === 0) toast('The agents voted 3 to 1 against it. The backups were deleted as a compromise.');
  });
}

// data-on is where the policy stands, and data-back what is said when it has gone back there.
function addSwitch(li, n) {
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
}

const danger = ['Delete the organisation', 'Are you sure?', 'Is your manager sure?', 'Are the agents sure?'];
let dared = 0;
