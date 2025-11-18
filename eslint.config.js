import eslint from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier'
import eslintPluginPrettier from 'eslint-plugin-prettier/recommended'
import globals from 'globals'

export default [
  { ignores: ['**/dist'] },
  {
    extends: [eslint.configs.recommended],
    rules: {
      'no-console': 'warn',
      'no-debugger': 'warn',
    },
  },
  // CLI工具特殊配置 - bin目录
  {
    files: ['bin/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    rules: {
      'no-console': 'off', // CLI工具需要console输出
    },
  },
  eslintConfigPrettier,
  eslintPluginPrettier,
]
