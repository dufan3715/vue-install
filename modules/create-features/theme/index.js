/**
 * @file 主题切换特性安装器
 * @description
 * 负责将 theme 模板复制到目标工程，在 main.ts 中注册 theme 插件，
 * 并自动检测 Layout 与 Header 组件，完成 ThemeSwitcher 的 AST 注入与插槽替换。
 */

import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { uninstallSkillDoc } from '../../../utils/agentDocs.js'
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
 * antdv-next 的组件 API 与 antd v4 兼容，复用 ant-design-vue 的模板
 * @param {string} uiLibrary - UI 库名称
 * @returns {string} 模板目录路径
 */
function getThemeSwitcherTemplateDir(uiLibrary) {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  const uiDir = path.join(currentDir, '../../create-ui')
  const libDir = uiLibrary === 'antdv-next' ? 'ant-design-vue' : uiLibrary
  return path.join(uiDir, libDir, 'components', 'theme-switcher')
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
  // antdv-next API 兼容 antd v4，可复用 antdv 的 theme-switcher 组件模板
  if (deps['antdv-next']) return 'antdv-next'
  if (deps['element-plus']) return 'element-plus'
  if (deps['vant']) return 'vant'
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
 * 主题 CSS 变量块（与 theme/README.md 的可用变量表一一对应）
 */
const THEME_CSS_VARIABLES = `/* vue-install:theme variables */
:root {
  --color-background: #ffffff;
  --color-background-soft: #f7f8fa;
  --color-background-mute: #eef0f3;
  --color-foreground: #1f2329;
  --color-foreground-soft: #4e5561;
  --color-foreground-mute: #8a9099;
  --color-border: #e5e7eb;
  --color-border-soft: #f0f1f3;
  --color-primary: #1677ff;
  --color-primary-soft: #4096ff;
  --color-primary-foreground: #ffffff;
  --color-success: #52c41a;
  --color-warning: #faad14;
  --color-danger: #ff4d4f;
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.06);
  --shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  --shadow-md: 0 4px 16px rgba(0, 0, 0, 0.1);
  --shadow-lg: 0 8px 32px rgba(0, 0, 0, 0.12);
}

:root.dark {
  --color-background: #101014;
  --color-background-soft: #17171c;
  --color-background-mute: #202027;
  --color-foreground: #f0f1f3;
  --color-foreground-soft: #b8bcc4;
  --color-foreground-mute: #6d737d;
  --color-border: #2c2f36;
  --color-border-soft: #1f2126;
  --color-primary: #4096ff;
  --color-primary-soft: #1677ff;
  --color-primary-foreground: #ffffff;
  --color-success: #73d13d;
  --color-warning: #ffc53d;
  --color-danger: #ff7875;
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.4);
  --shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  --shadow-md: 0 4px 16px rgba(0, 0, 0, 0.55);
  --shadow-lg: 0 8px 32px rgba(0, 0, 0, 0.6);
}`

/**
 * 向 main.css 注入主题 CSS 变量（幂等：已存在 --color-background 时跳过）
 * @param {string} targetDir - 目标项目目录
 */
function injectThemeCssVariables(targetDir) {
  const mainCssPath = path.join(targetDir, 'src/assets/styles/main.css')
  if (!fs.existsSync(mainCssPath)) return

  const mainCss = fs.readFileSync(mainCssPath, 'utf-8')
  if (mainCss.includes('--color-background')) return

  fs.writeFileSync(mainCssPath, `${mainCss.trimEnd()}\n\n${THEME_CSS_VARIABLES}\n`)
}

/**
 * 向 index.html 注入同步主题初始化脚本（DOM 首次渲染前同步设置 class 与 color-scheme）
 * @param {string} targetDir - 目标项目目录
 */
function injectThemeInitScript(targetDir) {
  const indexHtmlPath = path.join(targetDir, 'index.html')
  if (!fs.existsSync(indexHtmlPath)) return

  const indexHtml = fs.readFileSync(indexHtmlPath, 'utf-8')
  if (indexHtml.includes('data-vue-install="theme-init"')) return

  const initScript = `  <script data-vue-install="theme-init">
    ;(function () {
      try {
        var t = localStorage.getItem('__theme__')
        if (t === 'system') {
          t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
        }
        if (t === 'dark') document.documentElement.classList.add('dark')
        document.documentElement.style.colorScheme = t === 'dark' ? 'dark' : 'light'
      } catch (e) {}
    })()
  </script>`

  const headMatch = indexHtml.match(/<head(\s[^>]*)?>/i)
  if (!headMatch) return
  const insertPos = headMatch.index + headMatch[0].length
  fs.writeFileSync(
    indexHtmlPath,
    `${indexHtml.slice(0, insertPos)}\n${initScript}${indexHtml.slice(insertPos)}`,
  )
}

/**
 * Theme 主题切换功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) {
    fs.removeSync(path.join(targetDir, 'src/theme'))
    uninstallSkillDoc(targetDir, 'theme')
    return
  }

  const templateDir = getTemplateDir()
  const themeTargetDir = path.join(targetDir, 'src/theme')

  fs.copySync(templateDir, themeTargetDir)
  // 覆盖安装时清理旧版随模板分发的 README（文档现统一收敛到 .agents/skills/）
  fs.removeSync(path.join(themeTargetDir, 'README.md'))

  injectThemeCssVariables(targetDir)
  injectThemeInitScript(targetDir)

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
