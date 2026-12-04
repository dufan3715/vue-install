/**
 * @file Sass/SCSS 预处理器安装器
 * @description
 * 负责在目标项目中安装 sass 依赖，并配置 stylelint-config-standard-scss 及 Tailwind 兼容规则。
 */

import fs from 'fs-extra'
import path from 'path'
import { Project, SyntaxKind } from 'ts-morph'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { addArrayElement } from '../../../utils/tsMorphHelpers.js'

/**
 * Sass 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) return

  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.devDependencies['sass'] = `^${await getPackageVersion('sass', '1.108.2')}`
  packageJson.devDependencies['stylelint-config-standard-scss'] =
    `^${await getPackageVersion('stylelint-config-standard-scss', '18.0.0')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  const stylelintConfigPath = path.join(targetDir, 'stylelint.config.js')
  if (fs.existsSync(stylelintConfigPath)) {
    addArrayElement(stylelintConfigPath, {
      arrayPath: 'extends',
      element: "'stylelint-config-standard-scss'",
      position: 'before:stylelint-config-standard',
      checkDuplicate: (text) => text.includes('stylelint-config-standard-scss'),
    })

    const hasTailwindcss =
      packageJson.dependencies?.tailwindcss || packageJson.devDependencies?.tailwindcss

    if (hasTailwindcss) {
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

            sourceFile.saveSync()
          }
        }
      }
    }
  }
}

export default featureHandler
