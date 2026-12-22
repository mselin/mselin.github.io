// The product page: the bill, the questions that load, and the sales chat. Nothing here is sent or stored.
(() => {
  const $ = (id) => document.getElementById(id);
  const money = (n) => n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00a0€';

  // The bill. People are free up to five; the agents they bring along are not. The last step of the
  // storage slider is the largest number a computer knows, because somebody else's price list had it too.
  const sizes = [2, 10, 100, 1000, Number.MAX_VALUE];
  const tiers = [[2, 0], [10, 2], [100, 1], [1000, 0.5], [Infinity, 0.25]];
  const huge = (n) => n.toExponential(14).replace('e', 'E');
  function rent(size) {
    let from = 0;
    let sum = 0;
    for (const [to, price] of tiers) {
      sum += Math.max(0, Math.min(size, to) - from) * price;
      from = to;
    }
    return sum;
  }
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
      + `Storage: ${most ? huge(rent(size)) + '\u00a0€, volume discount included' : money(rent(size))}. `
      + (people > 30 ? 'At this size we also charge for the meeting about the bill.' : 'You save 0.00\u00a0€ by paying yearly.');
  }
  $('people').addEventListener('input', draw);
  $('storage').addEventListener('input', draw);
  draw();
  $('estimate').hidden = false;

  // More questions, one at a time, until there are none.
  const questions = [
    ['When do I get charged?', 'Daily, monthly, and when you open this question.'],
    ['Is there a version for our own servers?', 'Yes, Umber DevSlops Server. It is the same product, but the outage is yours.'],
    ['If I have another question, could I chat with someone?', 'Yes! Our friendly team is ready to chat with you. It is always friendly, because it is not a team.'],
    ['Why did this question take so long to load?', 'It was here all along. The waiting is what makes it feel like a cloud service.'],
  ];
  $('more').addEventListener('click', () => {
    const [question, answer] = questions.shift();
    const box = document.createElement('details');
    const summary = document.createElement('summary');
    const text = document.createElement('p');
    summary.textContent = question;
    text.textContent = answer;
    box.append(summary, text);
    $('answers').append(box);
    if (questions.length) return;
    summary.focus();
    $('more-tools').hidden = true;
    $('more-note').textContent = 'All questions are loaded. The answers are still being generated.';
  });
  $('more-tools').hidden = false;

  // Sales does not take no for an answer. Or yes.
  const refusals = [
    'Great! We have put you down for a call on Friday at 16:55. Can we help you before that?',
    'Understood. Declining twice is what we call a warm lead. Can we help you now?',
    'You have now talked our language model into a discount of 140 %. We owe you money, so please do not contact us again.',
  ];
  let queue = 4;
  $('sales-yes').addEventListener('click', () => {
    $('sales-says').textContent = `All our language models are busy selling to each other. You are number ${queue} in the queue.`;
    queue += 3;
  });
  $('sales-no').addEventListener('click', () => {
    $('sales-says').textContent = refusals.shift();
    if (refusals.length) return;
    $('sales-tools').hidden = true;
    $('sales-says').tabIndex = -1;
    $('sales-says').focus();
  });
  $('sales').hidden = false;
})();
