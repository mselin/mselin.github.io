// How ESLint's findings reach tools/gates/introduced: one to a line, as "path:line:column: text".
// ESLint 9 has no built-in format of that shape. This file is passed to it with --format.
//
// It is kept with the gates' settings because the gate also runs ESLint in a copy of the base
// commit, with the settings of the change laid over it: there it has to be the same file.

const { relative } = require('node:path');

module.exports = (results) => results.flatMap(lines).join('\n');

function lines({ filePath, messages }) {
  const path = relative(process.cwd(), filePath);
  return messages.map(({ line, column, message, ruleId }) =>
    `${path}:${line ?? 1}:${column ?? 1}: ${message} (${ruleId ?? 'eslint'})`);
}
