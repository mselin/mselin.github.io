// One service at a time, chosen by the #hash of the address.
//
// Each service is a <section class="view"> in the page, and the menu at the side links to their ids.
// Showing one hides the others and marks its link as the current page. Arriving at one, by a link or
// by the address, also moves the focus to its heading, so that a screen reader says where it is.
//
// Not here: what a service does. One that has to draw itself again when it comes into view says so
// with whenShown().

const views = [...document.querySelectorAll('.view')];
const links = [...document.querySelectorAll('.side a')];
const redraws = new Map();

export function startViews() {
  addEventListener('hashchange', arrive);
}

// The service the address names, or the first one. No focus moves: the visitor has only just come.
export function showFirst() {
  show((wanted() || views[0]).id);
}

export function arrive() {
  const view = wanted();
  if (!view) return;
  show(view.id);
  scrollTo(0, 0);
  view.querySelector('h2').focus({ preventScroll: true });
}

export function whenShown(id, redraw) {
  redraws.set(id, redraw);
}

const wanted = () => views.find((view) => '#' + view.id === location.hash);

function show(id) {
  views.forEach((view) => { view.hidden = view.id !== id; });
  links.forEach((link) => {
    if (link.hash !== '#' + id) { link.removeAttribute('aria-current'); return; }
    link.setAttribute('aria-current', 'page');
    // On a phone the menu scrolls sideways.
    const menu = link.parentElement;
    menu.scrollLeft = link.offsetLeft - (menu.clientWidth - link.offsetWidth) / 2;
  });
  redraws.get(id)?.();
}
