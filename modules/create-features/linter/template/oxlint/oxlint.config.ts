/**
 * @file Oxlint 配置文件
 * @description
 * Oxlint 极速代码检查配置，继承 TypeScript、Vue 及 Unicorn 规则集，自动注入 AutoImport 全局变量。
 */

import { defineConfig } from 'oxlint'

// 需要 Node.js >= 22.22.2：oxlint 通过 Node 原生 TS 支持加载 .ts 配置
// （生成项目的 package.json 已通过 engines 声明该要求）
// with type attribute 是必需的：缺少该属性时 JSON 导入会报 ERR_IMPORT_ATTRIBUTE_MISSING
import autoImports from './.eslintrc-auto-import.json' with { type: 'json' }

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
      Object.entries(autoImports.globals).map(([key, _value]) => [key, 'readonly']),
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
