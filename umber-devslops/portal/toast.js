// The status line at the bottom of the page: one sentence on what just happened, read out by a screen
// reader and gone after nine seconds. A new sentence replaces the one before it.
import { $ } from '../dom.js';

let timer;

export function toast(text) {
  clearTimeout(timer);
  $('toast').textContent = text;
  timer = setTimeout(() => { $('toast').textContent = ''; }, 9000);
}
