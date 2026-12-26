// Time: the demo pretends to work for a moment before it gets something wrong.

export const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
