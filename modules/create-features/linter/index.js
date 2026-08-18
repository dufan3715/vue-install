/**
 * @file 代码规范与格式化 (Linter) 模块处理器
 * @description
 * 支持配置两种现代前端代码质量工具链：
 * 1. Oxlint + Oxfmt：基于 Rust 的下一代超高速 Lint 与 Formatter 方案；
 * 2. ESLint + Prettier + Stylelint：经典、高度成熟的规范方案。
 * 自动配置 package.json 脚本、依赖项、lint-staged 以及 VSCode 推荐插件。
 */

import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { getPackageVersion } from '../../../utils/packageHelpers.js'

/**
 * 获取模板目录路径
 * @returns {string} 模板目录路径
 */
function getTemplateDir() {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  return path.join(currentDir, 'template')
}

/**
 * Linter 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 * @param {object} options - 选项
 * @param {string} [options.linter='oxc'] - 选择的 linter ('eslint' 或 'oxc')
 */
export async function featureHandler(selected, targetDir, options = {}) {
  const { linter = 'oxc' } = options

  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)

  if (!packageJson.devDependencies) {
    packageJson.devDependencies = {}
  }
  if (!packageJson.scripts) {
    packageJson.scripts = {}
  }

  // 0. 拷贝通用的规范配置 (如 stylelint)
  const stylelintTemplateDir = path.join(getTemplateDir(), 'stylelint')
  if (fs.existsSync(stylelintTemplateDir)) {
    fs.copySync(stylelintTemplateDir, targetDir)
  }

  // 共用 stylelint 依赖
  const stylelintDeps = {
    stylelint: '^16.25.0',
    'postcss-html': '^2.0.0',
    'stylelint-config-recess-order': '^7.4.0',
    'stylelint-config-recommended-vue': '^1.6.1',
    'stylelint-config-standard': '^39.0.1',
    'stylelint-order': '^7.0.0',
  }
  for (const [dep, version] of Object.entries(stylelintDeps)) {
    packageJson.devDependencies[dep] = `^${await getPackageVersion(dep, version.replace('^', ''))}`
  }

  packageJson.scripts['lint:style'] = 'stylelint "**/*.{css,scss,less,vue}"'

  if (linter === 'eslint') {
    // 1. 拷贝 eslint 及其配套（prettier）的配置文件
    const eslintTemplateDir = path.join(getTemplateDir(), 'eslint')
    fs.copySync(eslintTemplateDir, targetDir)
    const prettierTemplateDir = path.join(getTemplateDir(), 'prettier')
    fs.copySync(prettierTemplateDir, targetDir)

    // 2. 添加相关依赖
    const eslintDeps = {
      '@eslint/js': '^9.39.1',
      '@typescript-eslint/eslint-plugin': '^8.46.3',
      '@typescript-eslint/parser': '^8.46.3',
      eslint: '^9.39.1',
      'eslint-config-prettier': '^10.1.8',
      'eslint-plugin-perfectionist': '^4.15.1',
      'eslint-plugin-prettier': '^5.5.4',
      'eslint-plugin-vue': '^10.5.1',
      globals: '^16.5.0',
      prettier: '^3.6.2',
      'typescript-eslint': '^8.46.3',
      'vue-eslint-parser': '^10.2.0',
    }

    packageJson.devDependencies['lint-staged'] =
      `^${await getPackageVersion('lint-staged', '16.2.6')}`

    for (const [dep, version] of Object.entries(eslintDeps)) {
      packageJson.devDependencies[dep] =
        `^${await getPackageVersion(dep, version.replace('^', ''))}`
    }

    // 3. 配置 scripts
    packageJson.scripts['lint'] = 'eslint .'
    packageJson.scripts['lint:fix'] = 'eslint --fix .'
    packageJson.scripts['format'] = 'prettier .'
    packageJson.scripts['format:fix'] = 'prettier --write .'

    // 4. 配置 lint-staged
    packageJson['lint-staged'] = {
      '*.{js,ts,tsx,vue}': ['eslint --fix', 'prettier --write'],
      '*.{css,less,scss,vue}': ['stylelint --fix', 'prettier --write'],
      '*.{json,md,html}': ['prettier --write'],
    }
  } else if (linter === 'oxc') {
    // 1. 拷贝 oxlint 和 oxfmt 相关配置文件
    const oxlintTemplateDir = path.join(getTemplateDir(), 'oxlint')
    fs.copySync(oxlintTemplateDir, targetDir)
    const oxfmtTemplateDir = path.join(getTemplateDir(), 'oxfmt')
    fs.copySync(oxfmtTemplateDir, targetDir)

    // 2. 添加 oxlint 等相关依赖
    packageJson.devDependencies['oxlint'] = `^${await getPackageVersion('oxlint', '1.51.0')}`
    packageJson.devDependencies['oxfmt'] = `^${await getPackageVersion('oxfmt', '0.57.0')}`
    packageJson.devDependencies['lint-staged'] =
      `^${await getPackageVersion('lint-staged', '16.2.6')}`
    packageJson.devDependencies['tsx'] = `^${await getPackageVersion('tsx', '4.21.0')}`

    // 2. 配置 scripts
    packageJson.scripts['lint'] = `NODE_OPTIONS='--import tsx' oxlint`
    packageJson.scripts['lint:fix'] = `NODE_OPTIONS='--import tsx' oxlint --fix`
    packageJson.scripts['format'] = 'oxfmt --check'
    packageJson.scripts['format:fix'] = 'oxfmt'

    // 3. 配置 lint-staged
    packageJson['lint-staged'] = {
      '*.{js,ts,tsx,vue}': ['pnpm run lint:fix', 'oxfmt --no-error-on-unmatched-pattern'],
      '*.{css,less,scss,vue}': ['stylelint --fix', 'oxfmt --no-error-on-unmatched-pattern'],
      '*.{json,md,html}': ['oxfmt --no-error-on-unmatched-pattern'],
    }

    // 4. 修改 .vscode 配置使用 Oxc 插件
    const vscodeExtensionsPath = path.join(targetDir, '.vscode/extensions.json')
    if (fs.existsSync(vscodeExtensionsPath)) {
      const extensionsJson = fs.readJsonSync(vscodeExtensionsPath)
      if (extensionsJson.recommendations) {
        extensionsJson.recommendations = extensionsJson.recommendations.filter(
          (ext) => ext !== 'dbaeumer.vscode-eslint' && ext !== 'esbenp.prettier-vscode',
        )
        extensionsJson.recommendations.push('oxc.oxc-vscode')
        fs.writeJsonSync(vscodeExtensionsPath, extensionsJson, { spaces: 2 })
      }
    }

    const vscodeSettingsPath = path.join(targetDir, '.vscode/settings.json')
    if (fs.existsSync(vscodeSettingsPath)) {
      const settingsJson = fs.readJsonSync(vscodeSettingsPath)

      Object.keys(settingsJson).forEach((key) => {
        if (settingsJson[key] === 'esbenp.prettier-vscode') {
          settingsJson[key] = 'oxc.oxc-vscode'
        } else if (typeof settingsJson[key] === 'object' && settingsJson[key] !== null) {
          Object.keys(settingsJson[key]).forEach((subKey) => {
            if (settingsJson[key][subKey] === 'esbenp.prettier-vscode') {
              settingsJson[key][subKey] = 'oxc.oxc-vscode'
            }
          })
        }
      })

      delete settingsJson['prettier.requireConfig']
      delete settingsJson['eslint.useFlatConfig']
      delete settingsJson['eslint.validate']
      if (settingsJson['editor.codeActionsOnSave']) {
        delete settingsJson['editor.codeActionsOnSave']['source.fixAll.eslint']
      }

      fs.writeJsonSync(vscodeSettingsPath, settingsJson, { spaces: 2 })
    }
  }

  // 写入 package.json
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

export default featureHandler
