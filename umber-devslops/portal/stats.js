// The two numbers on the Overview that every service adds to: lines of code written, and test coverage.
// They only go up. Lines read stays at 11, in the HTML.
import { $ } from '../dom.js';
import { thousands } from './words.js';

let lines = 48211;
let coverage = 104;

export function wrote(more) {
  lines += more;
  $('stat-lines').textContent = thousands(lines);
}

// Gives the coverage back, for the sentence that boasts about it.
export function cover(more) {
  coverage += more;
  $('stat-coverage').textContent = coverage + '%';
  return coverage;
}
