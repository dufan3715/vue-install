/**
 * @see https://prettier.io/docs/configuration
 * @type {import("prettier").Config}
 */
export default {
  $schema: 'https://json.schemastore.org/prettierrc',
  semi: false,
  singleQuote: true,
  printWidth: 100,
  overrides: [
    {
      files: '*.json',
      options: { printWidth: 60 },
    },
  ],
}
