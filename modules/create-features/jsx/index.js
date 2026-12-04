/**
 * @file JSX / TSX 语法支持安装器
 * @description
 * 负责安装 @vitejs/plugin-vue-jsx 插件，并在 vite.config.ts、tsconfig 及 ESLint 中配置 JSX 支持。
 */

import chalk from 'chalk'
import fs from 'fs-extra'
import path from 'path'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { hasFeatureMarker } from '../../../utils/templateMarkers.js'
import { addArrayElement, addImport } from '../../../utils/tsMorphHelpers.js'

/**
 * JSX 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 * @param {object} options - 选项
 * @param {string} [options.linter='oxc'] - 选中的 Linter 方案
 */
export async function featureHandler(selected, targetDir, options = {}) {
  if (!selected) return

  const { linter = 'oxc' } = options

  // 1. 添加 @vitejs/plugin-vue-jsx 依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.devDependencies['@vitejs/plugin-vue-jsx'] =
    `^${await getPackageVersion('@vitejs/plugin-vue-jsx', '5.1.6')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 2. 修改 vite.config.ts - 添加 JSX 插件
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  if (fs.existsSync(viteConfigPath) && !hasFeatureMarker(viteConfigPath)) {
    addImport(viteConfigPath, {
      defaultImport: 'vueJsx',
      moduleSpecifier: '@vitejs/plugin-vue-jsx',
    })
    addArrayElement(viteConfigPath, {
      arrayPath: 'plugins',
      element: 'vueJsx()',
      position: 'end',
      checkDuplicate: (text) => text.includes('vueJsx()'),
    })
  }

  // 3. 修改 tsconfig.app.json 或 tsconfig.json - 添加 JSX 配置
  const tsconfigAppPath = path.join(targetDir, 'tsconfig.app.json')
  const tsconfigBasePath = path.join(targetDir, 'tsconfig.json')
  const targetTsconfig = fs.existsSync(tsconfigAppPath)
    ? tsconfigAppPath
    : fs.existsSync(tsconfigBasePath)
      ? tsconfigBasePath
      : null

  if (targetTsconfig) {
    try {
      const tsconfigData = fs.readJsonSync(targetTsconfig)
      if (!tsconfigData.compilerOptions) {
        tsconfigData.compilerOptions = {}
      }
      tsconfigData.compilerOptions.jsx = 'preserve'
      tsconfigData.compilerOptions.jsxImportSource = 'vue'
      fs.writeJsonSync(targetTsconfig, tsconfigData, { spaces: 2 })
    } catch (_error) {
      console.warn(
        chalk.yellow(
          `⚠ 提示: 解析 ${path.basename(targetTsconfig)} 失败（可能包含 JSON 注释），请手动检查并配置 "jsx": "preserve" 和 "jsxImportSource": "vue"`,
        ),
      )
    }
  }

  // 4. 修改 eslint.config.ts - 添加 JSX 支持 (仅限 eslint 模式)
  if (linter === 'eslint') {
    const eslintConfigPath = path.join(targetDir, 'eslint.config.ts')

    const newJsxConfig = `{
      files: ['**/*.tsx', '**/*.jsx'],
      languageOptions: {
        parser: tseslint.parser,
        parserOptions: {
          ecmaFeatures: {
            jsx: true,
          },
        },
      },
      rules: {
        'vue/multi-word-component-names': 'off',
      },
    }`
    if (fs.existsSync(eslintConfigPath)) {
      addArrayElement(eslintConfigPath, {
        arrayPath: 'defineConfig',
        element: newJsxConfig,
        position: 'before:configPrettier',
        checkDuplicate: (text) => text.includes('**/*.tsx'),
      })
    }
  }
}

export default featureHandler
