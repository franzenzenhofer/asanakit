import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const NAMED_EXPORTS = {
  selector: 'ExportDefaultDeclaration, ExportSpecifier[exported.name="default"]',
  message: 'Export it by its name.',
};

/** Whoever reads `draw(line, true)` cannot tell what is true. A field of an options object has a name at the call. */
const NO_BOOLEAN_PARAMETERS = {
  selector: [
    '.params[typeAnnotation.typeAnnotation.type="TSBooleanKeyword"]',
    '.params > TSTypeAnnotation > TSUnionType > TSBooleanKeyword',
    'AssignmentPattern.params[right.raw=/^(true|false)$/]',
  ].join(', '),
  message: 'No boolean parameters: take an options object, or write two functions.',
};

/** In the path of a URL a space is `%20`, so in a folder with a space in its name it is no path of the disk. */
const NO_PATHNAME_AS_PATH = {
  selector: 'MemberExpression[property.name="pathname"] > NewExpression.object > MemberExpression.arguments[object.type="MetaProperty"]',
  message: 'This is no path of a file. Use fileURLToPath.',
};

export default tseslint.config(
  { ignores: ['.claude/**', '**/dist/**', 'node_modules/**', 'coverage/**', 'out/**', 'eslint.config.js', '.dependency-cruiser.cjs', 'scripts/coverage-folders.cjs'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/explicit-function-return-type': ['error', { allowExpressions: false }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-syntax': ['error', NAMED_EXPORTS, NO_BOOLEAN_PARAMETERS, NO_PATHNAME_AS_PATH],
      'no-warning-comments': ['error', { terms: ['todo', 'fixme', 'xxx'], location: 'anywhere' }],
      // A written `default` is a decision about the rest; a forgotten case is an error.
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
      'no-magic-numbers': 'off',
      'max-lines': ['error', { max: 450, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 30, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 4],
      complexity: ['error', 12],
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
      'no-console': 'off',
    },
  },
  {
    files: ['**/*.test.ts', 'tests/**/*.ts', 'apps/*/tests/**/*.ts', 'scripts/**/*.ts'],
    rules: {
      '@typescript-eslint/explicit-function-return-type': 'off',
      'max-lines': 'off',
    },
  },
  {
    // The `describe` around the tests of one thing is a function too, and as long as they are together.
    files: ['**/*.test.ts'],
    rules: { 'max-lines-per-function': 'off' },
  },
  {
    // Vite and Vitest read the default export of their config files, and Vite gives the address of a file as one.
    files: ['**/*.config.ts', 'apps/studio/src/engine/font-files.d.ts'],
    rules: { 'no-restricted-syntax': ['error', NO_BOOLEAN_PARAMETERS, NO_PATHNAME_AS_PATH] },
  },
);
