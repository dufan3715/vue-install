import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import {
  addArrayElement,
  addImport,
  addStatementBefore,
  hasSlot,
  modifyVueScriptAST,
  replaceSlot,
} from '../../../utils/tsMorphHelpers.js'

/**
 * 获取模板目录路径
 * @returns {string} 模板目录路径
 */
function getTemplateDir() {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  return path.join(currentDir, 'template')
}

/**
 * 获取 LocaleSwitcher 组件模板目录
 * @param {string} uiLibrary - UI 库名称
 * @returns {string} 模板目录路径
 */
function getLocaleSwitcherTemplateDir(uiLibrary) {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  const componentsDir = path.join(currentDir, '../../create-components')
  return path.join(componentsDir, 'locale-switcher', uiLibrary, 'LocaleSwitcher')
}

/**
 * 检测 UI 库类型
 * @param {string} targetDir - 目标项目目录
 * @returns {string|null} UI 库名称
 */
function detectUILibrary(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  if (!fs.existsSync(packageJsonPath)) return null

  const packageJson = fs.readJsonSync(packageJsonPath)
  const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }

  if (deps['ant-design-vue']) return 'ant-design-vue'
  if (deps['element-plus']) return 'element-plus'
  return null
}

/**
 * i18n 功能的集成点配置
 * 当 i18n 安装后，检测并集成依赖 i18n 的模块
 */
const integrationPoints = {
  /**
   * Layout 组件集成
   */
  layout: {
    detect: (targetDir) => fs.existsSync(path.join(targetDir, 'src/components/Layout/Header.vue')),

    integrate: async (targetDir) => {
      const uiLibrary = detectUILibrary(targetDir)

      // Header.vue 注入 LocaleSwitcher
      const headerPath = path.join(targetDir, 'src/components/Layout/Header.vue')
      if (fs.existsSync(headerPath) && hasSlot(headerPath, 'i18n', 'LocaleSwitcher')) {
        // AST: 添加 LocaleSwitcher import
        modifyVueScriptAST(headerPath, (sourceFile) => {
          const hasImport = sourceFile.getImportDeclarations().some((imp) => {
            return imp.getModuleSpecifierValue() === '@/components/LocaleSwitcher/index.vue'
          })

          if (!hasImport) {
            // 直接使用 ts-morph API 添加 import
            sourceFile.addImportDeclaration({
              defaultImport: 'LocaleSwitcher',
              moduleSpecifier: '@/components/LocaleSwitcher/index.vue',
            })
          }
        })

        // 替换占位符
        replaceSlot(headerPath, 'i18n', 'LocaleSwitcher', '<LocaleSwitcher />')

        // 复制 LocaleSwitcher 组件
        if (uiLibrary) {
          const localeSwitcherTemplateDir = getLocaleSwitcherTemplateDir(uiLibrary)
          const localeSwitcherTargetDir = path.join(targetDir, 'src/components/LocaleSwitcher')

          if (fs.existsSync(localeSwitcherTemplateDir)) {
            fs.ensureDirSync(localeSwitcherTargetDir)
            fs.copySync(localeSwitcherTemplateDir, localeSwitcherTargetDir)
          }
        }
      }
    },
  },

  // 未来扩展：其他依赖 i18n 的模块
}

/**
 * Vue I18n 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) {
    // 如果未选择，删除 i18n 目录（如果存在）
    fs.removeSync(path.join(targetDir, 'src/i18n'))
    return
  }

  // 1. 复制模板文件到目标项目
  const templateDir = getTemplateDir()
  const i18nTargetDir = path.join(targetDir, 'src/i18n')
  fs.copySync(templateDir, i18nTargetDir)

  // 2. 添加 vue-i18n 依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['vue-i18n'] = `^${await getPackageVersion('vue-i18n', '11.1.12')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 3. 修改 vite.config.ts - 添加 AutoImport
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  addArrayElement(viteConfigPath, {
    arrayPath: 'AutoImport.imports',
    element: "'vue-i18n'",
    position: 'end',
    checkDuplicate: (text) => text.includes("'vue-i18n'"),
  })

  // 4. 修改 main.ts - 添加 i18n 插件
  const mainTsPath = path.join(targetDir, 'src/main.ts')
  addImport(mainTsPath, {
    defaultImport: 'i18n',
    moduleSpecifier: '@/i18n',
  })
  addStatementBefore(mainTsPath, {
    targetPattern: 'app.mount(',
    newStatement: 'app.use(i18n)',
    targetType: 'call',
  })

  // 5. 添加 VSCode i18n-ally 扩展推荐
  const vscodeExtensionsPath = path.join(targetDir, '.vscode/extensions.json')
  if (fs.existsSync(vscodeExtensionsPath)) {
    const vscodeExtensions = fs.readJsonSync(vscodeExtensionsPath)
    if (!vscodeExtensions.recommendations.includes('lokalise.i18n-ally')) {
      vscodeExtensions.recommendations.push('lokalise.i18n-ally')
      fs.writeJsonSync(vscodeExtensionsPath, vscodeExtensions, { spaces: 2 })
    }
  }

  // 6. 检测并集成依赖 i18n 的模块
  await runIntegrations(targetDir)
}

/**
 * 运行 i18n 功能的所有集成点
 * 供其他模块（如 layout）在安装后调用
 * @param {string} targetDir - 目标项目目录
 */
export async function runIntegrations(targetDir) {
  for (const [name, point] of Object.entries(integrationPoints)) {
    if (point.detect(targetDir)) {
      await point.integrate(targetDir)
    }
  }
}

export default featureHandler
