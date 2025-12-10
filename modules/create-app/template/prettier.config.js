/**
 * @see https://prettier.io/docs/configuration
 * @type {import("prettier").Config}
 */
export default {
  plugins: [],
  $schema: 'https://json.schemastore.org/prettierrc',
  semi: false,
  singleQuote: true,
  printWidth: 100,
  endOfLine: 'lf',
  organizeImportsSkipDestructiveCodeActions: true,
  overrides: [
    {
      files: '*.json',
      options: { printWidth: 60 },
    },
  ],
}
