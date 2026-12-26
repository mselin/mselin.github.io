// What the demo leaves to chance. Every surprise on the page comes through these two, so a test that
// holds Math.random holds the whole demo.

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

// A whole number from low to high, both included.
export const between = (low, high) => low + Math.floor(Math.random() * (high - low + 1));
