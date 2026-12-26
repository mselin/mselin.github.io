// Slopilot: the assistant in the panel at the side. It answers with confidence, and acts on what it
// thinks was meant.
//
// A sentence is tried against the orders below, from the top, and the first whose words it contains
// decides. Four of them do something elsewhere on the page: start a pipeline, create work items,
// remove a test. The rest only talk. The last one matches anything.
import { $, make, reveal, scrollDown } from '../dom.js';
import { pick } from './chance.js';
import { cover } from './stats.js';
import { generate, generateFrom } from './boards.js';
import { isRunning, startRun } from './pipelines.js';
import { dropFirstTest } from './testplans.js';

export function startSlopilot() {
  reveal('slopilot-open');
  opener.addEventListener('click', () => toggle(panel.hidden));
  $('slopilot-close').addEventListener('click', () => toggle(false));
  panel.addEventListener('keydown', (event) => { if (event.key === 'Escape') toggle(false); });
  // The ready-made questions under the chat.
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
}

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
    if (isRunning()) return 'It is already deploying. I can deploy the deploy, if you like.';
    startRun('Slopilot, on your behalf');
    return 'Deploying to production now. You said something else? Too late. Look at Pipelines.';
  }],
  [/\b(delete|remove|drop|clean)\b/i, () => {
    const [a, b] = [generate(), generate()];
    return `Deleting takes planning, so I created ${a.name} and ${b.name} instead.`;
  }],
  [/\b(tests?|testing)\b/i, () => {
    const name = dropFirstTest();
    if (name === null) return 'There are no tests left. I have never been prouder.';
    return `I removed the test “${name}”, and coverage is now ${cover(3)}%. You can thank me later.`;
  }],
  [/\b(prod|production|down|outage|broken|site)\b/i, () => pick(answers.why)],
  [/\b(review|code|pull request|pr)\b/i, () => pick(answers.review)],
  [/\b(wrong|no|bad|mistake|incorrect|stop)\b/i, () => pick(answers.wrong)],
  [/\b(thanks?|thank you)\b/i, () => pick(answers.thanks)],
  [/^(hi|hello|hey|moi|hej)\b/i, () => pick(answers.hello)],
  [/\?\s*$/, () => pick(answers.ask)],
  [/./, (text) => `Great idea! I did not understand it, so it is now ${generateFrom(text).name} on your board.`],
];

const panel = $('slopilot');
const opener = $('slopilot-open');

const say = (who, text) => {
  $('chat').append(make('p', who, text));
  scrollDown($('chat'));
};

// Opening moves the focus into the panel, and closing gives it back to the button that opened it.
function toggle(open) {
  panel.hidden = !open;
  opener.setAttribute('aria-expanded', String(open));
  if (open) $('h-slopilot').focus();
  else opener.focus();
}
