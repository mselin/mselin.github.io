// The bill on the product page. People are free up to five; the agents they bring along are not.
(() => {
  const $ = (id) => document.getElementById(id);
  const money = (n) => n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  function draw() {
    const people = Number($('people').value);
    const agents = people * 384;
    $('people-out').textContent = people;
    $('bill').textContent = `${people} ${people === 1 ? 'person' : 'people'}: ${money(Math.max(0, people - 5) * 6.66)}. `
      + `The ${agents.toLocaleString('en-GB')} agents they brought along: ${money(agents * 6.66)} per month. `
      + (people > 30 ? 'At this size we also charge for the meeting about the bill.' : 'You save 0.00 € by paying yearly.');
  }
  $('estimate').hidden = false;
  $('people').addEventListener('input', draw);
  draw();
})();
