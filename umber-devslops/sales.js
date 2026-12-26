// The sales chat on the product page. Sales does not take no for an answer. Or yes: a yes joins a
// queue that only grows, and the third no ends the chat.
import { $ } from './dom.js';

export function startSales() {
  $('sales-yes').addEventListener('click', () => {
    $('sales-says').textContent = `All our language models are busy selling to each other. You are number ${queue} in the queue.`;
    queue += 3;
  });
  $('sales-no').addEventListener('click', () => {
    $('sales-says').textContent = refusals.shift();
    if (refusals.length) return;
    // The buttons go, and the focus with them: it moves to the last thing sales said.
    $('sales-tools').hidden = true;
    $('sales-says').tabIndex = -1;
    $('sales-says').focus();
  });
  $('sales').hidden = false;
}

const refusals = [
  'Great! We have put you down for a call on Friday at 16:55. Can we help you before that?',
  'Understood. Declining twice is what we call a warm lead. Can we help you now?',
  'You have now talked our language model into a discount of 140%. We owe you money, so please do not contact us again.',
];
let queue = 4;
