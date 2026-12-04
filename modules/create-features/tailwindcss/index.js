/**
 * @file Tailwind CSS 特性安装器
 * @description
 * 负责安装 Tailwind CSS v4 及 @tailwindcss/vite 插件，
 * 自动配置 Vite 插件链、Prettier 排序插件、Stylelint 兼容规则以及主样式文件入口。
 */

import fs from 'fs-extra'
import path from 'path'
import { Project, SyntaxKind } from 'ts-morph'
import { atomicWriteFileSync, addArrayElement, addImport } from '../../../utils/tsMorphHelpers.js'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { hasFeatureMarker } from '../../../utils/templateMarkers.js'

/**
 * Tailwind CSS 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 * @param {object} options - 选项
 * @param {string} [options.linter='oxc'] - 选择的代码检查方案
 */
export async function featureHandler(selected, targetDir, options = {}) {
  if (!selected) return

  const { linter = 'oxc' } = options

  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.devDependencies['tailwindcss'] = `^${await getPackageVersion('tailwindcss', '4.3.5')}`
  packageJson.devDependencies['@tailwindcss/vite'] =
    `^${await getPackageVersion('@tailwindcss/vite', '4.3.5')}`

  if (linter === 'eslint') {
    packageJson.devDependencies['prettier-plugin-tailwindcss'] =
      `^${await getPackageVersion('prettier-plugin-tailwindcss', '0.8.1')}`
  }
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  if (fs.existsSync(viteConfigPath) && !hasFeatureMarker(viteConfigPath)) {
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
  }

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

  // 兼容寻找主样式文件路径
  let mainCssPath = path.join(targetDir, 'src/assets/styles/main.css')
  let isNewlyCreated = false
  if (!fs.existsSync(mainCssPath)) {
    const styleCssPath = path.join(targetDir, 'src/style.css')
    if (fs.existsSync(styleCssPath)) {
      mainCssPath = styleCssPath
    } else {
      fs.ensureDirSync(path.dirname(mainCssPath))
      fs.writeFileSync(mainCssPath, '')
      isNewlyCreated = true
    }
  }

  let mainCss = fs.readFileSync(mainCssPath, 'utf-8')

  if (!mainCss.includes("@import 'tailwindcss'")) {
    mainCss = mainCss.replace(/\*,\s*\*::before,\s*\*::after\s*\{\s*[\s\S]*?\}/g, '')

    // CSS 规范要求 @import 必须位于其他语句之前：若直接把 tailwind 的
    // @custom-variant/@layer 插在已有前置 @import 之后，会切断后续 @import（浏览器直接忽略）。
    // 因此先剥离既有的前置 @import 块，重组为：tailwind @import → 既有 @import → tailwind 其余语句 → 原内容
    const leadingImportRegex = /^\s*@import\s+[^;]+;\s*/
    const leadingImports = []
    let rest = mainCss
    let matched
    while ((matched = rest.match(leadingImportRegex)) !== null) {
      leadingImports.push(matched[0].trim())
      rest = rest.slice(matched[0].length)
    }

    const tailwindImport = "@import 'tailwindcss';"
    const tailwindRest = `@custom-variant dark (&:where(.dark, .dark *));

@layer base {
  * {
    scrollbar-width: none;
    -ms-overflow-style: none;
  }

  ::-webkit-scrollbar {
    display: none;
  }
}`

    mainCss = [tailwindImport, ...leadingImports, tailwindRest, rest]
      .filter((part) => part.trim().length > 0)
      .join('\n\n')

    atomicWriteFileSync(mainCssPath, `${mainCss}\n`)
  }

  // 若新建了样式文件，确认 main.ts 中导入了该文件
  if (isNewlyCreated) {
    const mainTsPath = path.join(targetDir, 'src/main.ts')
    if (fs.existsSync(mainTsPath)) {
      addImport(mainTsPath, {
        moduleSpecifier: './assets/styles/main.css',
      })
    }
  }
}

export default featureHandler
