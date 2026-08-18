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
 * 生成子项目的 ESLint 配置内容（extend 根目录配置）
 * @param {string} appName - 子项目名称（pc / h5）
 * @returns {string} eslint.config.ts 文件内容
 */
function generateAppEslintConfig(appName) {
  return `import { defineConfig } from 'eslint/config'
import rootConfig from '../../eslint.config.js'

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
  return `import { defineConfig } from 'oxlint'
import oxlintGlobalConfig from '../../oxlint.config'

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
  packageJson.scripts['lint:style'] =
    'stylelint "apps/**/*.{css,scss,less,vue}" "shared/**/*.{css,scss,less,vue}"'

  if (linter === 'eslint') {
    // --- 2a. ESLint：拷贝根目录配置 ---
    const eslintTemplateDir = path.join(getTemplateDir(), 'eslint')
    fs.copySync(eslintTemplateDir, rootDir)
    const prettierTemplateDir = path.join(getTemplateDir(), 'prettier')
    fs.copySync(prettierTemplateDir, rootDir)

    // 依赖
    const eslintDeps = {
      '@eslint/js': '^9.39.1',
      '@typescript-eslint/eslint-plugin': '^8.46.3',
      '@typescript-eslint/parser': '^8.46.3',
      eslint: '^9.39.1',
      'eslint-config-prettier': '^10.1.8',
      'eslint-plugin-perfectionist': '^4.15.1',
      'eslint-plugin-prettier': '^5.5.4',
      'eslint-plugin-vue': '^10.5.1',
      prettier: '^3.6.2',
      'typescript-eslint': '^8.46.3',
      'vue-eslint-parser': '^10.2.0',
      globals: '^16.5.0',
    }
    packageJson.devDependencies['lint-staged'] =
      `^${await getPackageVersion('lint-staged', '16.2.6')}`
    for (const [dep, version] of Object.entries(eslintDeps)) {
      packageJson.devDependencies[dep] =
        `^${await getPackageVersion(dep, version.replace('^', ''))}`
    }

    // 脚本
    packageJson.scripts['lint'] = 'eslint .'
    packageJson.scripts['lint:fix'] = 'eslint --fix .'
    packageJson.scripts['format'] = 'prettier .'
    packageJson.scripts['format:fix'] = 'prettier --write .'

    // lint-staged：覆盖 apps/** 和 shared/**
    packageJson['lint-staged'] = {
      'apps/**/*.{js,ts,tsx,vue}': ['eslint --fix', 'prettier --write'],
      'shared/**/*.{js,ts,tsx,vue}': ['eslint --fix', 'prettier --write'],
      'apps/**/*.{css,less,scss,vue}': ['stylelint --fix', 'prettier --write'],
      'shared/**/*.{css,less,scss,vue}': ['stylelint --fix', 'prettier --write'],
      'apps/**/*.{json,md,html}': ['prettier --write'],
      'shared/**/*.{json,md,html}': ['prettier --write'],
      '*.{js,ts,json,md}': ['eslint --fix', 'prettier --write'],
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
    packageJson.devDependencies['oxlint'] = `^${await getPackageVersion('oxlint', '1.51.0')}`
    packageJson.devDependencies['oxfmt'] = `^${await getPackageVersion('oxfmt', '0.57.0')}`
    packageJson.devDependencies['lint-staged'] =
      `^${await getPackageVersion('lint-staged', '16.2.6')}`
    packageJson.devDependencies['tsx'] = `^${await getPackageVersion('tsx', '4.21.0')}`

    // 脚本
    packageJson.scripts['lint'] = `NODE_OPTIONS='--import tsx' oxlint`
    packageJson.scripts['lint:fix'] = `NODE_OPTIONS='--import tsx' oxlint --fix`
    packageJson.scripts['format'] = 'oxfmt --check'
    packageJson.scripts['format:fix'] = 'oxfmt'

    // lint-staged
    packageJson['lint-staged'] = {
      'apps/**/*.{js,ts,tsx,vue}': ['pnpm run lint:fix', 'oxfmt --no-error-on-unmatched-pattern'],
      'shared/**/*.{js,ts,tsx,vue}': ['pnpm run lint:fix', 'oxfmt --no-error-on-unmatched-pattern'],
      'apps/**/*.{css,less,scss,vue}': ['stylelint --fix', 'oxfmt --no-error-on-unmatched-pattern'],
      'shared/**/*.{css,less,scss,vue}': [
        'stylelint --fix',
        'oxfmt --no-error-on-unmatched-pattern',
      ],
      'apps/**/*.{json,md,html}': ['oxfmt --no-error-on-unmatched-pattern'],
      'shared/**/*.{json,md,html}': ['oxfmt --no-error-on-unmatched-pattern'],
      '*.{js,ts,json,md}': ['pnpm run lint:fix', 'oxfmt --no-error-on-unmatched-pattern'],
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
    const vscodeExtensionsPath = path.join(rootDir, '.vscode/extensions.json')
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

  // 写入根目录 package.json
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

export default monorepoLinterHandler
