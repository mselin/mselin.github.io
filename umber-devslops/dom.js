// Finding and building a page's elements: what every part of the product page and of the demo does to
// its page, written once. Not here: anything about one part.

export const $ = (id) => document.getElementById(id);

// Text always goes in as text, never as HTML: visitors type some of it.
export const make = (tag, className, ...children) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...children);
  return el;
};

export const button = (text, className, onClick) => {
  const el = make('button', 'btn ' + className, text);
  el.type = 'button';
  el.addEventListener('click', onClick);
  return el;
};

// A table row: its name as the row's heading, then a cell for each of the rest. A cell given as a list
// gets every part of the list.
export const row = (name, ...cells) => {
  const head = make('th', '', name);
  head.scope = 'row';
  return make('tr', '', head, ...cells.map((cell) => make('td', '', ...[cell].flat())));
};

export const pill = (kind, text) => make('span', 'pill ' + kind, text);

// The controls are hidden in the HTML, for a visitor whose browser runs no script.
export const reveal = (...ids) => ids.forEach((id) => { $(id).hidden = false; });

// A button that was disabled while it worked has lost the focus. It gets it back unless the visitor moved on.
export const giveBack = (el) => { if ([document.body, null, el].includes(document.activeElement)) el.focus(); };

export const scrollDown = (el) => { el.scrollTop = el.scrollHeight; };
