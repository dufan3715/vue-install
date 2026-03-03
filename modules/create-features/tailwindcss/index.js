import fs from 'fs-extra'
import path from 'path'
import { Project, SyntaxKind } from 'ts-morph'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { addArrayElement, addImport } from '../../../utils/tsMorphHelpers.js'

/**
 * Tailwind CSS 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir, options = {}) {
  if (!selected) return

  const { linter = 'oxc' } = options

  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.devDependencies['tailwindcss'] =
    `^${await getPackageVersion('tailwindcss', '4.1.17')}`
  packageJson.devDependencies['@tailwindcss/vite'] =
    `^${await getPackageVersion('@tailwindcss/vite', '4.1.17')}`

  if (linter === 'eslint') {
    packageJson.devDependencies['prettier-plugin-tailwindcss'] =
      `^${await getPackageVersion('prettier-plugin-tailwindcss', '0.7.2')}`
  }
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  addImport(viteConfigPath, {
    defaultImport: 'tailwindcss',
    moduleSpecifier: '@tailwindcss/vite',
  })
  addArrayElement(viteConfigPath, {
    arrayPath: 'plugins',
    element: 'tailwindcss()',
    position: 'end',
    checkDuplicate: (text) => text.includes('tailwindcss()'),
  })

  if (linter === 'eslint') {
    const prettierPath = path.join(targetDir, 'prettier.config.js')
    if (fs.existsSync(prettierPath)) {
      addArrayElement(prettierPath, {
        arrayPath: 'plugins',
        element: "'prettier-plugin-tailwindcss'",
        position: 'start',
        checkDuplicate: (text) => text.includes("'prettier-plugin-tailwindcss'"),
      })
    }
  }

  const stylelintConfigPath = path.join(targetDir, 'stylelint.config.js')
  if (fs.existsSync(stylelintConfigPath)) {
    const hasSass = packageJson.dependencies?.sass || packageJson.devDependencies?.sass

    const project = new Project()
    const sourceFile = project.addSourceFileAtPath(stylelintConfigPath)

    const objectLiterals = sourceFile.getDescendantsOfKind(SyntaxKind.ObjectLiteralExpression)
    const configObject = objectLiterals[0]

    if (configObject) {
      const rulesProperty = configObject.getProperty('rules')

      if (rulesProperty) {
        const rulesObject = rulesProperty.getInitializer()
        if (rulesObject && rulesObject.getKind() === SyntaxKind.ObjectLiteralExpression) {
          const atRuleNoUnknownConfig = `[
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
        'custom-variant',
        'import',
      ],
    },
  ]`

          if (hasSass) {
            const existingAtRule = rulesObject.getProperty("'at-rule-no-unknown'")
            if (existingAtRule) {
              existingAtRule.setInitializer('null')
            } else {
              rulesObject.addPropertyAssignment({
                name: "'at-rule-no-unknown'",
                initializer: 'null',
              })
            }

            const existingScssRule = rulesObject.getProperty("'scss/at-rule-no-unknown'")
            if (!existingScssRule) {
              rulesObject.addPropertyAssignment({
                name: "'scss/at-rule-no-unknown'",
                initializer: atRuleNoUnknownConfig,
              })
            }
          } else {
            const existingRule = rulesObject.getProperty("'at-rule-no-unknown'")
            if (!existingRule) {
              rulesObject.addPropertyAssignment({
                name: "'at-rule-no-unknown'",
                initializer: atRuleNoUnknownConfig,
              })
            }
          }

          sourceFile.saveSync()
        }
      }
    }
  }

  const mainCssPath = path.join(targetDir, 'src/assets/styles/main.css')
  let mainCss = fs.readFileSync(mainCssPath, 'utf-8')

  if (!mainCss.includes("@import 'tailwindcss'")) {
    // 移除 CSS 重置，因为 Tailwind CSS 会处理这些
    mainCss = mainCss.replace(/\*,\s*\*::before,\s*\*::after\s*\{\s*[\s\S]*?\}/g, '')

    mainCss = `@import 'tailwindcss';

@custom-variant dark (&:where(.dark, .dark *));

@layer base {
  * {
    scrollbar-width: none;
    -ms-overflow-style: none;
  }

  ::-webkit-scrollbar {
    display: none;
  }
}

${mainCss}`
  }

  fs.writeFileSync(mainCssPath, mainCss)
}

export default featureHandler
