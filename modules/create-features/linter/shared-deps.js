/**
 * @file Linter 模块共享依赖表与工具
 * 集中维护各代码规范方案的依赖版本表、package.json 写入逻辑与 VSCode 扩展配置。
 */

import fs from 'fs-extra'
import path from 'path'
import { getPackageVersion } from '../../../utils/packageHelpers.js'

/** Stylelint 及其生态（两种 linter 方案共用） */
export const STYLELINT_DEPS = {
  stylelint: '^16.25.0',
  'postcss-html': '^2.0.0',
  'stylelint-config-recess-order': '^7.4.0',
  'stylelint-config-recommended-vue': '^1.6.1',
  'stylelint-config-standard': '^39.0.1',
  'stylelint-order': '^7.0.0',
}

/** ESLint + Prettier 方案依赖 */
export const ESLINT_DEPS = {
  '@eslint/js': '^9.39.1',
  '@typescript-eslint/eslint-plugin': '^8.46.3',
  '@typescript-eslint/parser': '^8.46.3',
  eslint: '^9.39.1',
  'eslint-config-prettier': '^10.1.8',
  'eslint-plugin-perfectionist': '^4.15.1',
  'eslint-plugin-prettier': '^5.5.4',
  'eslint-plugin-vue': '^10.5.1',
  // ESLint 9 加载 .ts flat config 需要 jiti
  jiti: '^2.6.1',
  globals: '^16.5.0',
  prettier: '^3.6.2',
  'typescript-eslint': '^8.46.3',
  'vue-eslint-parser': '^10.2.0',
}

/** Oxlint + Oxfmt 方案依赖 */
export const OXC_DEPS = {
  oxlint: '^1.51.0',
  oxfmt: '^0.57.0',
}

/**
 * 将依赖表写入 packageJson.devDependencies（按表内 range 查询最新版本）
 * @param {object} packageJson - 目标 package.json 对象（就地修改）
 * @param {Record<string, string>} deps - 依赖表
 */
export async function applyDeps(packageJson, deps) {
  if (!packageJson.devDependencies) {
    packageJson.devDependencies = {}
  }
  await Promise.all(
    Object.entries(deps).map(async ([dep, version]) => {
      packageJson.devDependencies[dep] =
        `^${await getPackageVersion(dep, version.replace('^', ''))}`
    }),
  )
}

/**
 * Oxc 模式下调整 .vscode 配置：推荐插件切换为 Oxc，清理 ESLint/Prettier 残留设置
 * @param {string} rootDir - 项目根目录（单项目为项目目录，monorepo 为仓库根目录）
 */
export function applyVscodeOxcConfig(rootDir) {
  const vscodeExtensionsPath = path.join(rootDir, '.vscode/extensions.json')
  if (fs.existsSync(vscodeExtensionsPath)) {
    const extensionsJson = fs.readJsonSync(vscodeExtensionsPath)
    if (extensionsJson.recommendations) {
      extensionsJson.recommendations = extensionsJson.recommendations.filter(
        (ext) => ext !== 'dbaeumer.vscode-eslint' && ext !== 'esbenp.prettier-vscode',
      )
      if (!extensionsJson.recommendations.includes('oxc.oxc-vscode')) {
        extensionsJson.recommendations.push('oxc.oxc-vscode')
      }
      fs.writeJsonSync(vscodeExtensionsPath, extensionsJson, { spaces: 2 })
    }
  }

  const vscodeSettingsPath = path.join(rootDir, '.vscode/settings.json')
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
