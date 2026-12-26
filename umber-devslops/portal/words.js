// Numbers and names as they read in a sentence.

export const thousands = (n) => n.toLocaleString('en-GB');

export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "The human" is a name on a label and "the human" in the middle of a sentence.
export const inText = (name) => name.replace(/^The /, 'the ');
