// What ESLint looks for in the dead-code gate: a name that is declared and never used, and code
// that can never run. Fallow finds the unused files and exports, and does not look inside a module.
//
// Nothing is imported here, so ESLint alone is enough to run it: `make gates-tools` installs it.
// The gate runs it from the top of the repository over every script, the page tests included.

const rules = {
  'no-unused-vars': ['error', { vars: 'all', args: 'after-used', caughtErrors: 'all' }],
  'no-unused-private-class-members': 'error',
  'no-unreachable': 'error',
};

// A comment in a script cannot switch a rule off: ESLint reports the comment instead.
const linterOptions = { noInlineConfig: true };

export default [
  { files: ['**/*.js', '**/*.mjs'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }, linterOptions, rules },
  { files: ['**/*.cjs'], languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs' }, linterOptions, rules },
];
