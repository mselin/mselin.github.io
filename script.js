// The home page's one moving part: the line under the name types itself, one phrase after another,
// and stops on the last. index.html loads it with `defer`. It is a plain script and not a module, so
// that the page does the same when it is opened from disk.
//
// Without it, or for a visitor who has asked for less motion, the last phrase stands as the HTML has it.
(() => {
  const el = document.getElementById('typed');
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const phrases = ['Python, TypeScript, Go and C#', 'Talos, Flux and ZFS', 'C64 SID music', 'Full-stack and DevOps engineer · homelab builder'];
  // In milliseconds: a letter typed, a letter taken back, the rest on a finished phrase, the pause before the next.
  const [TYPE, ERASE, REST, PAUSE] = [55, 25, 1800, 350];
  let phrase = 0, shown = 0, erasing = false;
  el.textContent = '';
  (function tick() {
    const text = phrases[phrase];
    shown += erasing ? -1 : 1;
    el.textContent = text.slice(0, shown);
    let wait = erasing ? ERASE : TYPE;
    if (!erasing && shown === text.length) {
      // Stop on the last phrase so nothing keeps moving on the page.
      if (phrase === phrases.length - 1) { el.parentElement.classList.add('done'); return; }
      erasing = true; wait = REST;
    } else if (erasing && shown === 0) { erasing = false; phrase += 1; wait = PAUSE; }
    setTimeout(tick, wait);
  })();
})();
