import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const FORBIDDEN_STYLE_REGEX =
  /\b(?:bg-white|text-white|bg-black|text-black|ring-white|border-white|shadow-glow)\b|bg-gradient-|linear-gradient\(|radial-gradient\(|#[0-9a-fA-F]{3,8}\b|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\)/i;

const noHardcodedColorsPlugin = {
  rules: {
    'no-hardcoded-colors': {
      meta: {
        type: 'problem',
        docs: {
          description: 'Disallow hardcoded white/black, ad-hoc hex colors, gradients, and glows outside src/index.css.',
        },
        schema: [],
      },
      create(context) {
        function check(node, value) {
          if (typeof value !== 'string') return;
          const match = value.match(FORBIDDEN_STYLE_REGEX);
          if (match) {
            context.report({
              node,
              message: `Forbidden style token "${match[0]}". Use flat semantic tokens defined in src/index.css.`,
            });
          }
        }
        return {
          Literal(node) {
            check(node, node.value);
          },
          TemplateElement(node) {
            check(node, node.value?.raw);
          },
        };
      },
    },
  },
};

export default [
  { ignores: ['dist/**', 'node_modules/**', 'test-artifacts/**', 'e2e/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.es2022,
      },
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      quadcode: noHardcodedColorsPlugin,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-hooks/set-state-in-effect': 'off',
      'quadcode/no-hardcoded-colors': 'error',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-unused-vars': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
      'react-hooks/exhaustive-deps': 'off',
    },
  },
  {
    files: ['src/__tests__/**/*.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      'quadcode/no-hardcoded-colors': 'off',
    },
  },
];
