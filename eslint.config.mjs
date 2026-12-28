import css from '@eslint/css'
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

import cssBlockSpacing from './tooling/eslint/css-block-spacing.mjs'
import designTokens from './tooling/eslint/design-tokens.mjs'
import serverArchitecture from './tooling/eslint/server-architecture.mjs'
import statementSpacing from './tooling/eslint/statement-spacing.mjs'

export default defineConfig(
  {
    files: ['**/*.css'],
    language: 'css/css',
    plugins: { css },
    extends: ['css/recommended'],
  },
  {
    files: ['apps/client/**/*.css'],
    plugins: {
      project: { rules: { 'design-tokens': designTokens, 'css-block-spacing': cssBlockSpacing } },
    },
    rules: {
      'project/css-block-spacing': 'error',
      'project/design-tokens': 'error',
      'css/relative-font-units': 'error',
      'css/selector-complexity': ['error', { maxIds: 0, maxCombinators: 2 }],
    },
  },
  {
    files: ['apps/client/**/*.css'],
    ignores: ['apps/client/src/styles/global.css'],
    rules: {
      'css/no-invalid-properties': ['error', { allowUnknownVariables: true }],
    },
  },
  {
    files: ['apps/server/src/**/*.ts'],
    plugins: { backend: { rules: { architecture: serverArchitecture } } },
    rules: { 'backend/architecture': 'error' },
  },
  globalIgnores(['**/dist/**', '**/coverage/**', '**/.local/**', '.husky/_/**']),

  {
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
      reportUnusedInlineConfigs: 'error',
    },
  },
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    extends: [js.configs.recommended],
    rules: {
      curly: ['error', 'all'],
      eqeqeq: 'error',
      'no-duplicate-imports': 'error',
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-promise-executor-return': 'error',
      'no-self-compare': 'error',
      'no-unreachable-loop': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      'sort-imports': [
        'error',
        {
          allowSeparatedGroups: true,
          ignoreCase: true,
          memberSyntaxSortOrder: ['none', 'all', 'single', 'multiple'],
        },
      ],
    },
  },
  {
    files: ['**/*.{ts,mts,cts}'],
    plugins: { project: { rules: { 'statement-spacing': statementSpacing } } },
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
      '@typescript-eslint/no-unused-vars': ['error', { args: 'all', argsIgnorePattern: '^_' }],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/use-unknown-in-catch-callback-variable': 'error',
      'project/statement-spacing': 'error',
    },
  },
)
