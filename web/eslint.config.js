import nextVitals from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier/flat';
import jsdoc from 'eslint-plugin-jsdoc';
import globals from 'globals';

/**
 * ESLint configuration of the web application (flat config): Next.js rules (React, hooks,
 * accessibility, Core Web Vitals), JSDoc rules shared with the API. Formatting is left to Prettier.
 */
const config = [
  { ignores: ['.next/', 'out/', 'node_modules/', 'coverage/'] },

  ...nextVitals,

  {
    // Code runs in the browser and on the Next.js server: both sets of global variables are known.
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { jsdoc },
    rules: {
      // Exported functions and components are documented (in English, see CONTRIBUTING.md).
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
      // An undefined variable is an error at once, not a crash in the browser (found during US-16).
      'no-undef': 'error',
    },
  },

  // Last: turns off the rules that conflict with Prettier.
  prettier,
];

export default config;
