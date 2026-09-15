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
import {
  ESLINT_DEPS,
  OXC_DEPS,
  STYLELINT_DEPS,
  applyDeps,
  applyVscodeOxcConfig,
} from './shared-deps.js'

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

  // 共用 stylelint 依赖（版本表见 shared-deps.js）
  await applyDeps(packageJson, STYLELINT_DEPS)

  packageJson.scripts['lint:style'] = 'stylelint "**/*.{css,scss,less,vue}"'

  if (linter === 'eslint') {
    // 1. 拷贝 eslint 及其配套（prettier）的配置文件
    const eslintTemplateDir = path.join(getTemplateDir(), 'eslint')
    fs.copySync(eslintTemplateDir, targetDir)
    const prettierTemplateDir = path.join(getTemplateDir(), 'prettier')
    fs.copySync(prettierTemplateDir, targetDir)

    // 2. 添加相关依赖
    await applyDeps(packageJson, ESLINT_DEPS)

    packageJson.devDependencies['lint-staged'] =
      `^${await getPackageVersion('lint-staged', '16.2.6')}`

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
    // 注：oxlint >= 1.x 原生支持加载 .ts 配置（自动探测并编译），无需 NODE_OPTIONS/tsx
    await applyDeps(packageJson, OXC_DEPS)
    packageJson.devDependencies['lint-staged'] =
      `^${await getPackageVersion('lint-staged', '16.2.6')}`

    // 2. 配置 scripts（不使用 NODE_OPTIONS 前缀，保证 Windows 兼容）
    packageJson.scripts['lint'] = 'oxlint'
    packageJson.scripts['lint:fix'] = 'oxlint --fix'
    packageJson.scripts['format'] = 'oxfmt --check'
    packageJson.scripts['format:fix'] = 'oxfmt'

    // 3. 配置 lint-staged
    packageJson['lint-staged'] = {
      '*.{js,ts,tsx,vue}': ['pnpm run lint:fix', 'oxfmt --no-error-on-unmatched-pattern'],
      '*.{css,less,scss,vue}': ['stylelint --fix', 'oxfmt --no-error-on-unmatched-pattern'],
      '*.{json,md,html}': ['oxfmt --no-error-on-unmatched-pattern'],
    }

    // 4. 修改 .vscode 配置使用 Oxc 插件
    applyVscodeOxcConfig(targetDir)
  }

  // 写入 package.json
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

export default featureHandler
