import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import eslintConfigPrettier from 'eslint-config-prettier'
import eslintPluginPrettier from 'eslint-plugin-prettier/recommended'
import eslintPluginVue from 'eslint-plugin-vue'
import importPlugin from 'eslint-plugin-import'
import globals from 'globals'
import ts from 'typescript-eslint'
import autoImportGlobals from './.eslintrc-auto-import.json'

export default defineConfig(
  { ignores: ['*.d.ts', 'node_modules', '**/dist'] },
  { plugins: { import: importPlugin } },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    extends: [...eslintPluginVue.configs['flat/recommended']],
    files: ['*.vue', '**/*.vue'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
      parserOptions: {
        parser: ts.parser,
      },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/require-default-prop': 'warn',
      'vue/no-unused-vars': 'warn',
    },
  },
  {
    files: ['**/*.{vue,ts,js,tsx,jsx}'],
    languageOptions: {
      globals: autoImportGlobals.globals,
    },
  },
  {
    rules: {
      'no-console': 'warn',
      'no-debugger': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': 'warn',
    },
  },
  eslintConfigPrettier,
  eslintPluginPrettier,
)
