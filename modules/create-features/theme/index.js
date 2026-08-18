/**
 * @file 主题切换特性安装器
 * @description
 * 负责将 theme 模板复制到目标工程，在 main.ts 中注册 theme 插件，
 * 并自动检测 Layout 与 Header 组件，完成 ThemeSwitcher 的 AST 注入与插槽替换。
 */

import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import {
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
 * 获取 ThemeSwitcher 组件模板目录
 * @param {string} uiLibrary - UI 库名称
 * @returns {string} 模板目录路径
 */
function getThemeSwitcherTemplateDir(uiLibrary) {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  const uiDir = path.join(currentDir, '../../create-ui')
  return path.join(uiDir, uiLibrary, 'components', 'theme-switcher')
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
 * Theme 功能的集成点配置
 */
const integrationPoints = {
  /**
   * Layout 组件集成
   */
  layout: {
    detect: (targetDir) => fs.existsSync(path.join(targetDir, 'src/components/Layout/index.vue')),

    integrate: async (targetDir) => {
      const uiLibrary = detectUILibrary(targetDir)

      const layoutIndexPath = path.join(targetDir, 'src/components/Layout/index.vue')
      if (fs.existsSync(layoutIndexPath)) {
        modifyVueScriptAST(layoutIndexPath, (sourceFile) => {
          const hasUseThemeImport = sourceFile.getImportDeclarations().some((imp) => {
            const moduleSpecifier = imp.getModuleSpecifierValue()
            return (
              moduleSpecifier === '@/theme' &&
              imp.getNamedImports().some((named) => named.getName() === 'useTheme')
            )
          })

          if (!hasUseThemeImport) {
            const existingThemeImport = sourceFile.getImportDeclarations().find((imp) => {
              return imp.getModuleSpecifierValue() === '@/theme'
            })

            if (existingThemeImport) {
              const namedImports = existingThemeImport.getNamedImports()
              const hasUseTheme = namedImports.some((imp) => imp.getName() === 'useTheme')
              if (!hasUseTheme) {
                existingThemeImport.addNamedImport('useTheme')
              }
            } else {
              sourceFile.addImportDeclaration({
                namedImports: ['useTheme'],
                moduleSpecifier: '@/theme',
              })
            }
          }

          const varDecl = sourceFile
            .getVariableDeclarations()
            .find((v) => v.getName() === 'currentTheme')

          if (varDecl) {
            const varText = varDecl.getText()
            if (!varText.includes('useTheme()')) {
              const initializer = varDecl.getInitializer()
              if (initializer) {
                initializer.replaceWithText('useTheme().theme')
              } else {
                varDecl.setInitializer('useTheme().theme')
              }
            }
          }
        })
      }

      const headerPath = path.join(targetDir, 'src/components/Layout/Header.vue')
      if (fs.existsSync(headerPath) && hasSlot(headerPath, 'theme', 'ThemeSwitcher')) {
        modifyVueScriptAST(headerPath, (sourceFile) => {
          const hasImport = sourceFile.getImportDeclarations().some((imp) => {
            return imp.getModuleSpecifierValue() === '@/components/ThemeSwitcher/index.vue'
          })

          if (!hasImport) {
            sourceFile.addImportDeclaration({
              defaultImport: 'ThemeSwitcher',
              moduleSpecifier: '@/components/ThemeSwitcher/index.vue',
            })
          }
        })

        replaceSlot(headerPath, 'theme', 'ThemeSwitcher', '<ThemeSwitcher />')

        if (uiLibrary) {
          const themeSwitcherTemplateDir = getThemeSwitcherTemplateDir(uiLibrary)
          const themeSwitcherTargetDir = path.join(targetDir, 'src/components/ThemeSwitcher')

          if (fs.existsSync(themeSwitcherTemplateDir)) {
            fs.ensureDirSync(themeSwitcherTargetDir)
            fs.copySync(themeSwitcherTemplateDir, themeSwitcherTargetDir)
          }
        }
      }
    },
  },
}

/**
 * Theme 主题切换功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) {
    fs.removeSync(path.join(targetDir, 'src/theme'))
    return
  }

  const templateDir = getTemplateDir()
  const themeTargetDir = path.join(targetDir, 'src/theme')

  fs.copySync(templateDir, themeTargetDir)

  const mainTsPath = path.join(targetDir, 'src/main.ts')
  if (fs.existsSync(mainTsPath)) {
    addImport(mainTsPath, {
      defaultImport: 'theme',
      moduleSpecifier: '@/theme',
    })

    addStatementBefore(mainTsPath, {
      targetPattern: 'app.mount(',
      newStatement: 'app.use(theme)',
      targetType: 'call',
    })
  }

  await runIntegrations(targetDir)
}

/**
 * 运行 theme 功能的所有集成点
 * @param {string} targetDir - 目标项目目录
 */
export async function runIntegrations(targetDir) {
  for (const [, point] of Object.entries(integrationPoints)) {
    if (point.detect(targetDir)) {
      await point.integrate(targetDir)
    }
  }
}

export default featureHandler
