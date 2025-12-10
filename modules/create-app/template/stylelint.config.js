/** @type {import('stylelint').Config} */
export default {
  extends: [
    'stylelint-config-standard',
    'stylelint-config-recommended-vue',
    'stylelint-config-recess-order',
  ],
  plugins: ['stylelint-order'],
  rules: {
    'selector-class-pattern': null,
    'custom-property-pattern': null,
    'no-descending-specificity': null,
    'no-empty-source': null,
    'import-notation': 'string',
  },
  ignoreFiles: ['node_modules/**/*', 'dist/**/*', '**/*.js', '**/*.jsx', '**/*.ts', '**/*.tsx'],
}
