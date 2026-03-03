import { defineConfig } from 'oxlint'

import autoImports from './.eslintrc-auto-import.json'

export default defineConfig({
  plugins: ['typescript', 'vue', 'unicorn'],
  categories: {
    correctness: 'error',
  },
  env: {
    builtin: true,
    browser: true,
  },
  globals: {
    definePage: 'readonly',
    ...Object.fromEntries(
      Object.entries(autoImports.globals).map(([key, value]) => [key, 'readonly']),
    ),
  },
  ignorePatterns: ['**/*.d.ts', '**/node_modules/**', '**/dist/**'],
  rules: {
    // 与 correctness 默认级别不同的规则
    'no-debugger': 'warn',
    'no-unused-vars': [
      'warn',
      {
        args: 'all',
        argsIgnorePattern: '^_',
        caughtErrors: 'all',
        caughtErrorsIgnorePattern: '^_',
        destructuredArrayIgnorePattern: '^_',
        ignoreRestSiblings: true,
        varsIgnorePattern: '^_',
      },
    ],
    'no-console': 'warn',

    // TypeScript 规则
    '@typescript-eslint/no-explicit-any': 'off',

    // Vue 规则
    'vue/no-multiple-slot-args': 'warn',
    'vue/no-required-prop-with-default': 'warn',
  },
  overrides: [
    {
      files: ['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts'],
      rules: {
        'no-var': 'error',
        'prefer-const': 'error',
        'prefer-rest-params': 'error',
        'prefer-spread': 'error',
      },
    },
  ],
})
