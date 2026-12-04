import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  ESLINT_DEPS,
  OXC_DEPS,
  STYLELINT_DEPS,
  applyDeps,
  applyVscodeOxcConfig,
} from './shared-deps.js'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { sortScripts } from '../../../utils/packageScripts.js'

/**
 * 获取模板目录路径
 * @returns {string} 模板目录路径
 */
function getTemplateDir() {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  return path.join(currentDir, 'template')
}

/**
 * 生成子项目的 ESLint 配置内容（extend 根目录配置）
 * @param {string} appName - 子项目名称（pc / h5）
 * @returns {string} eslint.config.ts 文件内容
 */
function generateAppEslintConfig(appName) {
  // 根配置统一为 eslint.config.ts（模板残留的 eslint.config.js 已在创建流程中移除）
  return `import { defineConfig } from 'eslint/config'
import rootConfig from '../../eslint.config.ts'

export default defineConfig([
  ...rootConfig,
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.vue'],
    languageOptions: {
      globals: {
        // 可以在这里添加 ${appName} 专属全局变量
      },
    },
  },
])
`
}

/**
 * 生成子项目的 Oxlint 配置内容（extend 根目录配置）
 * @param {string} appName - 子项目名称（pc / h5）
 * @returns {string} oxlint.config.ts 文件内容
 */
function generateAppOxlintConfig(appName) {
  // 必须带 .ts 扩展名：oxlint 通过 Node 原生 ESM 加载 TS 配置，
  // 省略扩展名会报 ERR_MODULE_NOT_FOUND，导致根目录 pnpm lint 直接失败。
  return `import { defineConfig } from 'oxlint'
import oxlintGlobalConfig from '../../oxlint.config.ts'

export default defineConfig({
  // 继承根目录配置
  extends: [oxlintGlobalConfig],
  // 可以在这里添加 ${appName} 专属规则覆盖
})
`
}

/**
 * Monorepo 根目录 Linter 功能处理器
 *
 * 与单项目 linter handler 的区别：
 * 1. lint-staged 的路径覆盖 apps/** 和 shared/**
 * 2. stylelint 仅写到根目录（子项目继承）
 * 3. 在每个子项目目录创建继承根配置的子 eslint.config.ts / oxlint.config.ts
 *
 * @param {boolean} _selected - 保留参数，对 monorepo 始终为 true
 * @param {string} rootDir - Monorepo 根目录路径
 * @param {object} options - 选项
 * @param {string} options.linter - 'eslint' 或 'oxc'
 * @param {string[]} options.appNames - 子项目名称列表，如 ['pc', 'h5']
 * @param {string[]} options.styleTools - 样式工具列表，如 ['tailwindcss']
 */
export async function monorepoLinterHandler(_selected, rootDir, options = {}) {
  const { linter = 'oxc', appNames = ['pc', 'h5'], styleTools = [] } = options

  const packageJsonPath = path.join(rootDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)

  if (!packageJson.devDependencies) {
    packageJson.devDependencies = {}
  }
  if (!packageJson.scripts) {
    packageJson.scripts = {}
  }

  // --- 1. 共用：stylelint 到根目录 ---
  const stylelintTemplateDir = path.join(getTemplateDir(), 'stylelint')
  if (fs.existsSync(stylelintTemplateDir)) {
    fs.copySync(stylelintTemplateDir, rootDir)
  }
  // 按需动态追加 Tailwind 的 at-rule 忽略
  if (styleTools.includes('tailwindcss')) {
    const stylelintConfigPath = path.join(rootDir, 'stylelint.config.js')
    if (fs.existsSync(stylelintConfigPath)) {
      const configText = fs.readFileSync(stylelintConfigPath, 'utf8')
      const hasRule = configText.includes('at-rule-no-unknown')
      if (!hasRule) {
        const tailwindRule = `    'at-rule-no-unknown': [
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
    ],\n`
        const updatedText = configText.replace(/rules:\s*{\n/, (match) => `${match}${tailwindRule}`)
        fs.writeFileSync(stylelintConfigPath, updatedText)
      }
    }
  }
  await applyDeps(packageJson, STYLELINT_DEPS)
  packageJson.scripts['lint:style'] =
    'stylelint "apps/**/*.{css,scss,less,vue}" "shared/**/*.{css,scss,less,vue}"'

  if (linter === 'eslint') {
    // --- 2a. ESLint：拷贝根目录配置 ---
    const eslintTemplateDir = path.join(getTemplateDir(), 'eslint')
    fs.copySync(eslintTemplateDir, rootDir)
    const prettierTemplateDir = path.join(getTemplateDir(), 'prettier')
    fs.copySync(prettierTemplateDir, rootDir)

    // 依赖
    await applyDeps(packageJson, ESLINT_DEPS)
    packageJson.devDependencies['lint-staged'] =
      `^${await getPackageVersion('lint-staged', '17.6.2')}`

    // 脚本
    // lint 前先启动一次 Vite，补齐被忽略的自动生成文件（eslintrc/dts/route-map）
    packageJson.scripts['lint'] = 'pnpm sync:types && eslint .'
    packageJson.scripts['lint:fix'] = 'pnpm sync:types && eslint --fix .'
    // format 语义统一为“检查”，写入由 format:fix 负责
    packageJson.scripts['format'] = 'prettier --check .'
    packageJson.scripts['format:fix'] = 'prettier --write .'

    // lint-staged：覆盖 apps/** 和 shared/**
    // 按文件类型分组、组内串行：避免 .vue 同时命中 eslint 与 stylelint 任务时并发写同一文件导致修复丢失
    packageJson['lint-staged'] = {
      'apps/**/*.{js,mjs,cjs,ts,tsx}': ['eslint --fix', 'prettier --write'],
      'apps/**/*.vue': ['eslint --fix', 'stylelint --fix', 'prettier --write'],
      'apps/**/*.{css,less,scss}': ['stylelint --fix', 'prettier --write'],
      'shared/**/*.{js,mjs,cjs,ts,tsx}': ['eslint --fix', 'prettier --write'],
      'shared/**/*.vue': ['eslint --fix', 'stylelint --fix', 'prettier --write'],
      'shared/**/*.{css,less,scss}': ['stylelint --fix', 'prettier --write'],
      'apps/**/*.{json,md,html}': ['prettier --write'],
      'shared/**/*.{json,md,html}': ['prettier --write'],
      '*.{js,mjs,cjs,ts,json,md}': ['eslint --fix', 'prettier --write'],
    }

    // 在每个子项目写继承根配置的 eslint.config.ts
    for (const appName of appNames) {
      const appDir = path.join(rootDir, 'apps', appName)
      if (fs.existsSync(appDir)) {
        const appEslintConfigPath = path.join(appDir, 'eslint.config.ts')
        fs.writeFileSync(appEslintConfigPath, generateAppEslintConfig(appName))
        // 清理可能存在的 oxlint.config.ts（模板残留）
        const appOxlintConfigPath = path.join(appDir, 'oxlint.config.ts')
        if (fs.existsSync(appOxlintConfigPath)) {
          fs.removeSync(appOxlintConfigPath)
        }
      }
    }
  } else if (linter === 'oxc') {
    // --- 2b. Oxlint：拷贝根目录配置 ---
    const oxlintTemplateDir = path.join(getTemplateDir(), 'oxlint')
    fs.copySync(oxlintTemplateDir, rootDir)
    const oxfmtTemplateDir = path.join(getTemplateDir(), 'oxfmt')
    fs.copySync(oxfmtTemplateDir, rootDir)

    // 依赖
    // 注：oxlint >= 1.x 原生支持加载 .ts 配置（自动探测并编译），无需 NODE_OPTIONS/tsx
    await applyDeps(packageJson, OXC_DEPS)
    packageJson.devDependencies['lint-staged'] =
      `^${await getPackageVersion('lint-staged', '17.6.2')}`

    // 脚本（不使用 NODE_OPTIONS 前缀，保证 Windows 兼容）
    // lint 前先启动一次 Vite，补齐被忽略的自动生成文件（eslintrc/dts/route-map）
    packageJson.scripts['lint'] = 'pnpm sync:types && oxlint'
    packageJson.scripts['lint:fix'] = 'pnpm sync:types && oxlint --fix'
    packageJson.scripts['format'] = 'oxfmt --check'
    packageJson.scripts['format:fix'] = 'oxfmt'

    // lint-staged
    // 按文件类型分组、组内串行：避免 .vue 同时命中 oxlint 与 stylelint 任务时并发写同一文件导致修复丢失
    packageJson['lint-staged'] = {
      'apps/**/*.{js,mjs,cjs,ts,tsx}': [
        'pnpm run lint:fix',
        'oxfmt --no-error-on-unmatched-pattern',
      ],
      'apps/**/*.vue': [
        'pnpm run lint:fix',
        'stylelint --fix',
        'oxfmt --no-error-on-unmatched-pattern',
      ],
      'apps/**/*.{css,less,scss}': ['stylelint --fix', 'oxfmt --no-error-on-unmatched-pattern'],
      'shared/**/*.{js,mjs,cjs,ts,tsx}': [
        'pnpm run lint:fix',
        'oxfmt --no-error-on-unmatched-pattern',
      ],
      'shared/**/*.vue': [
        'pnpm run lint:fix',
        'stylelint --fix',
        'oxfmt --no-error-on-unmatched-pattern',
      ],
      'shared/**/*.{css,less,scss}': ['stylelint --fix', 'oxfmt --no-error-on-unmatched-pattern'],
      'apps/**/*.{json,md,html}': ['oxfmt --no-error-on-unmatched-pattern'],
      'shared/**/*.{json,md,html}': ['oxfmt --no-error-on-unmatched-pattern'],
      '*.{js,mjs,cjs,ts,json,md}': ['pnpm run lint:fix', 'oxfmt --no-error-on-unmatched-pattern'],
    }

    // 在每个子项目写继承根配置的 oxlint.config.ts
    for (const appName of appNames) {
      const appDir = path.join(rootDir, 'apps', appName)
      if (fs.existsSync(appDir)) {
        const appOxlintConfigPath = path.join(appDir, 'oxlint.config.ts')
        fs.writeFileSync(appOxlintConfigPath, generateAppOxlintConfig(appName))
        // 清理可能存在的 eslint.config.ts（模板残留）
        const appEslintConfigPath = path.join(appDir, 'eslint.config.ts')
        if (fs.existsSync(appEslintConfigPath)) {
          fs.removeSync(appEslintConfigPath)
        }
      }
    }

    // .vscode 配置：切换为 Oxc 插件
    applyVscodeOxcConfig(rootDir)
  }

  // 统一 scripts 展示顺序后写入根目录 package.json
  packageJson.scripts = sortScripts(packageJson.scripts)
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

export default monorepoLinterHandler
