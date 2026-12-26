// More questions on the product page: each click on the button adds the next one, until there are
// none. They were here all along. The button is what makes them feel loaded.
import { $, make } from './dom.js';

export function startQuestions() {
  $('more').addEventListener('click', addNext);
  $('more-tools').hidden = false;
}

const questions = [
  ['When do I get charged?', 'Daily, monthly, and when you open this question.'],
  ['Is there a version for our own servers?', 'Yes, Umber DevSlops Server. It is the same product, but the outage is yours.'],
  ['If I have another question, can I chat with someone?', 'Yes! Our friendly team is ready to chat with you. It is always friendly, because it is not a team.'],
  ['Why did this question take so long to load?', 'It was here all along. The waiting is what makes it feel like a cloud service.'],
];

// After the last one the button goes, and the focus moves to that question: it would be lost with the button.
function addNext() {
  const [question, answer] = questions.shift();
  const summary = make('summary', '', question);
  $('answers').append(make('details', '', summary, make('p', '', answer)));
  if (questions.length) return;
  summary.focus();
  $('more-tools').hidden = true;
  $('more-note').textContent = 'All questions are loaded. The answers are still being generated.';
}
