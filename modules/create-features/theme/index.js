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
  const componentsDir = path.join(currentDir, '../../create-components')
  return path.join(componentsDir, 'theme-switcher', uiLibrary, 'ThemeSwitcher')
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
 * 当 theme 安装后，检测并集成依赖 theme 的模块
 */
const integrationPoints = {
  /**
   * Layout 组件集成
   */
  layout: {
    detect: (targetDir) => fs.existsSync(path.join(targetDir, 'src/components/Layout/index.vue')),

    integrate: async (targetDir) => {
      const uiLibrary = detectUILibrary(targetDir)

      // 1. Layout/index.vue 注入 useTheme
      const layoutIndexPath = path.join(targetDir, 'src/components/Layout/index.vue')
      if (fs.existsSync(layoutIndexPath)) {
        modifyVueScriptAST(layoutIndexPath, (sourceFile) => {
          // 检查是否已有 useTheme import
          const hasUseThemeImport = sourceFile.getImportDeclarations().some((imp) => {
            return imp.getModuleSpecifierValue() === '@/theme'
          })

          if (!hasUseThemeImport) {
            // 直接使用 ts-morph API 添加 import
            sourceFile.addImportDeclaration({
              namedImports: ['useTheme'],
              moduleSpecifier: '@/theme',
            })
          }

          // 替换 currentTheme 变量初始值
          const varDecl = sourceFile
            .getVariableDeclarations()
            .find((v) => v.getName() === 'currentTheme')

          if (varDecl) {
            const initializer = varDecl.getInitializer()
            if (initializer) {
              varDecl.setInitializer('useTheme().theme')
            }
          }
        })
      }

      // 2. Header.vue 注入 ThemeSwitcher
      const headerPath = path.join(targetDir, 'src/components/Layout/Header.vue')
      if (fs.existsSync(headerPath) && hasSlot(headerPath, 'theme', 'ThemeSwitcher')) {
        // AST: 添加 ThemeSwitcher import
        modifyVueScriptAST(headerPath, (sourceFile) => {
          const hasImport = sourceFile.getImportDeclarations().some((imp) => {
            return imp.getModuleSpecifierValue() === '@/components/ThemeSwitcher/index.vue'
          })

          if (!hasImport) {
            // 直接使用 ts-morph API 添加 import
            sourceFile.addImportDeclaration({
              defaultImport: 'ThemeSwitcher',
              moduleSpecifier: '@/components/ThemeSwitcher/index.vue',
            })
          }
        })

        // 替换占位符
        replaceSlot(headerPath, 'theme', 'ThemeSwitcher', '<ThemeSwitcher />')

        // 复制 ThemeSwitcher 组件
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

  // 未来扩展：其他依赖 theme 的模块
  // dashboard: { detect: ..., integrate: ... }
}

/**
 * Theme 主题切换功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) {
    // 如果未选择，删除 theme 目录（如果存在）
    fs.removeSync(path.join(targetDir, 'src/theme'))
    // 删除 theme.css（如果存在）
    fs.removeSync(path.join(targetDir, 'src/assets/styles/theme.css'))
    return
  }

  const templateDir = getTemplateDir()
  const themeTargetDir = path.join(targetDir, 'src/theme')

  // 1. 复制模板文件到目标项目（排除 theme.css）
  const filesToCopy = ['index.ts', 'useTheme.ts', 'ThemeProvider.vue', 'theme.d.ts']
  fs.ensureDirSync(themeTargetDir)
  for (const file of filesToCopy) {
    fs.copySync(path.join(templateDir, file), path.join(themeTargetDir, file))
  }

  // 2. 复制 theme.css 到 src/assets/styles/theme.css
  const themeCssPath = path.join(templateDir, 'theme.css')
  const themeCssTargetPath = path.join(targetDir, 'src/assets/styles/theme.css')
  fs.copySync(themeCssPath, themeCssTargetPath)

  // 3. 在 main.css 顶部添加 @import './theme.css';
  const mainCssPath = path.join(targetDir, 'src/assets/styles/main.css')
  if (fs.existsSync(mainCssPath)) {
    let mainCssContent = fs.readFileSync(mainCssPath, 'utf-8')

    // 检查是否已经导入了 theme.css
    if (!mainCssContent.includes("@import './theme.css'")) {
      // 在文件顶部添加 import
      mainCssContent = `@import './theme.css';\n\n${mainCssContent}`
      fs.writeFileSync(mainCssPath, mainCssContent)
    }
  }

  // 4. 修改 main.ts - 使用插件方式注册
  const mainTsPath = path.join(targetDir, 'src/main.ts')
  if (fs.existsSync(mainTsPath)) {
    // 添加导入
    addImport(mainTsPath, {
      defaultImport: 'theme',
      moduleSpecifier: '@/theme',
    })

    // 在 app.mount 之前添加 app.use(theme)
    addStatementBefore(mainTsPath, {
      targetPattern: 'app.mount(',
      newStatement: 'app.use(theme)',
      targetType: 'call',
    })
  }

  // 5. 检测并集成依赖 theme 的模块
  await runIntegrations(targetDir)
}

/**
 * 运行 theme 功能的所有集成点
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
