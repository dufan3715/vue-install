/**
 * @file ESLint 10 Flat Config 统一配置文件
 * @description
 * 整合 JS/TS、Vue 3 SFC、Perfectionist 属性排序、Prettier 冲突规避及自动导入声明。
 */

import js from '@eslint/js'
import configPrettier from 'eslint-config-prettier'
import perfectionist from 'eslint-plugin-perfectionist'
import pluginPrettier from 'eslint-plugin-prettier/recommended'
import pluginVue from 'eslint-plugin-vue'
import { defineConfig } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import vueEslintParser from 'vue-eslint-parser'
import autoImports from './.eslintrc-auto-import.json' with { type: 'json' }

export default defineConfig([
  { ignores: ['**/*.d.ts', '**/node_modules/**', '**/dist/**'] },
  {
    // 脚手架脚本（sync-auto-imports 等）运行在 Node 环境
    files: ['scripts/**/*.{js,mjs,cjs}'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  pluginVue.configs['flat/recommended'],
  perfectionist.configs['recommended-alphabetical'],
  pluginPrettier,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...autoImports.globals,
      },
    },
    rules: {
      'no-unused-vars': 'off',
      'no-console': 'warn',
      'no-debugger': 'warn',
      '@typescript-eslint/no-unused-vars': [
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
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      parser: vueEslintParser,
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: ['.vue'],
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/no-v-html': 'off',
      'vue/order-in-components': 'off',
    },
  },
  configPrettier,
])
