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
    'no-invalid-position-declaration': null,
    'no-empty-source': null,
    'import-notation': 'string',
    'custom-property-empty-line-before': null,
    'font-family-no-missing-generic-family-keyword': null,
    'nesting-selector-no-missing-scoping-root': null,
    'at-rule-no-unknown': [
      true,
      {
        ignoreAtRules: [
          'tailwind',
          'apply',
          'variants',
          'responsive',
          'screen',
          'layer',
          'theme',
          'utility',
          'custom-variant',
          'import',
        ],
      },
    ],
  },
  ignoreFiles: [
    'node_modules/**/*',
    'dist/**/*',
    'apps/*/dist/**/*',
    '**/*.js',
    '**/*.jsx',
    '**/*.ts',
    '**/*.tsx',
  ],
}
