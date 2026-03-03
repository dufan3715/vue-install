import fs from 'fs-extra'
import path from 'path'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { addArrayElement, addImport } from '../../../utils/tsMorphHelpers.js'

/**
 * JSX 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir, options = {}) {
  if (!selected) return

  const { linter = 'oxc' } = options

  // 1. 添加 @vitejs/plugin-vue-jsx 依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.devDependencies['@vitejs/plugin-vue-jsx'] =
    `^${await getPackageVersion('@vitejs/plugin-vue-jsx', '5.1.3')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 2. 修改 vite.config.ts - 添加 JSX 插件
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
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

  // 3. 修改 tsconfig.app.json - 添加 JSX 配置
  const tsconfigAppPath = path.join(targetDir, 'tsconfig.app.json')
  const tsconfigApp = fs.readJsonSync(tsconfigAppPath)
  if (!tsconfigApp.compilerOptions) {
    tsconfigApp.compilerOptions = {}
  }
  tsconfigApp.compilerOptions.jsx = 'preserve'
  tsconfigApp.compilerOptions.jsxImportSource = 'vue'
  fs.writeJsonSync(tsconfigAppPath, tsconfigApp, { spaces: 2 })

  // 4. 修改 eslint.config.ts - 添加 JSX 支持 (仅限 eslint 模式)
  if (linter === 'eslint') {
    const eslintConfigPath = path.join(targetDir, 'eslint.config.ts')

    // 为 .tsx 和 .jsx 文件添加配置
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
