import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import jsdoc from 'eslint-plugin-jsdoc';
import nodePlugin from 'eslint-plugin-n';
import globals from 'globals';

/** ESLint configuration of the API (flat config). Formatting is left to Prettier. */
export default [
  { ignores: ['node_modules/', 'coverage/'] },

  js.configs.recommended,
  nodePlugin.configs['flat/recommended-module'],

  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.node,
    },
    plugins: { jsdoc },
    rules: {
      // Exported functions, classes and methods are documented (in English, see CONTRIBUTING.md).
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: true,
          require: { FunctionDeclaration: true, ClassDeclaration: true, MethodDefinition: true },
          checkConstructors: false,
        },
      ],
      'jsdoc/check-param-names': 'error',
      'jsdoc/check-tag-names': 'error',
      'jsdoc/check-alignment': 'error',
      'jsdoc/require-param-name': 'error',

      eqeqeq: ['error', 'always'],
      'no-var': 'error',
      'prefer-const': 'error',
      'object-shorthand': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },

  {
    // The entry point is the only place allowed to stop the process.
    files: ['src/server.js'],
    rules: { 'n/no-process-exit': 'off' },
  },

  {
    // Test tools are development dependencies.
    files: ['tests/**/*.js', 'vitest.*.js', 'eslint.config.js'],
    rules: { 'n/no-unpublished-import': 'off' },
  },

  // Last: turns off the rules that conflict with Prettier.
  prettier,
];
