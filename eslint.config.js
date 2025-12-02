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
  eslintConfigPrettier,
  eslintPluginPrettier,
]
