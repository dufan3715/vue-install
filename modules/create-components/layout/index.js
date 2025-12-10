import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  findTemplateNode,
  modifyVueScriptAST,
  modifyVueTemplateAST,
} from '../../../utils/tsMorphHelpers.js'

/**
 * 获取模板目录路径
 * @param {string} moduleName - 模块名称
 * @param {string} uiLibrary - UI 库名称
 * @param {string} [componentName] - 组件名称（可选）
 * @returns {string} 模板目录路径
 */
function getTemplateDir(moduleName, uiLibrary, componentName) {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  // 回到 create-components 目录
  const componentsDir = path.dirname(currentDir)
  if (componentName) {
    return path.join(componentsDir, moduleName, uiLibrary, componentName)
  }
  return path.join(componentsDir, moduleName, uiLibrary)
}

/**
 * 功能信息
 */
export const featureInfo = {
  name: 'Layout 布局',
  value: 'layout',
  description: '创建带侧边栏和头部的布局组件',
}

/**
 * 支持的 UI 库列表
 */
export const supportedUILibraries = ['ant-design-vue']

/**
 * Layout 组件处理器
 * @param {string|null} uiLibrary - UI 库名称（ant-design-vue | element-plus | null）
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(uiLibrary, targetDir) {
  const layoutTargetDir = path.join(targetDir, 'src/components/Layout')

  // 如果没有选择 UI 库或不支持的 UI 库，不安装 Layout
  if (!uiLibrary || !supportedUILibraries.includes(uiLibrary)) {
    return
  }

  // 1. 复制 Layout 模板（从 Layout/ 子文件夹）
  const layoutTemplateDir = getTemplateDir('layout', uiLibrary, 'Layout')
  if (fs.existsSync(layoutTemplateDir)) {
    fs.ensureDirSync(layoutTargetDir)
    fs.copySync(layoutTemplateDir, layoutTargetDir)
  }

  // 2. 复制 Breadcrumb 组件（从 Breadcrumb/ 子文件夹）
  const breadcrumbTemplateDir = getTemplateDir('breadcrumb', uiLibrary, 'Breadcrumb')
  const breadcrumbTargetDir = path.join(targetDir, 'src/components/Breadcrumb')
  if (fs.existsSync(breadcrumbTemplateDir)) {
    fs.ensureDirSync(breadcrumbTargetDir)
    fs.copySync(breadcrumbTemplateDir, breadcrumbTargetDir)
  }

  // 3. 修改 App.vue - 添加 Layout import 并包裹 router-view
  const appVuePath = path.join(targetDir, 'src/App.vue')
  if (fs.existsSync(appVuePath)) {
    // 3.1 AST 修改 script：添加 Layout import
    modifyVueScriptAST(appVuePath, (sourceFile) => {
      const hasLayoutImport = sourceFile.getImportDeclarations().some((imp) => {
        return imp.getModuleSpecifierValue() === '@/components/Layout/index.vue'
      })

      if (!hasLayoutImport) {
        sourceFile.addImportDeclaration({
          defaultImport: 'Layout',
          moduleSpecifier: '@/components/Layout/index.vue',
        })
      }
    })

    // 3.2 AST 修改 template：包裹 router-view 并添加 page-content 属性
    modifyVueTemplateAST(appVuePath, (ast, content) => {
      // 在 AST 的 children 中查找 router-view
      const routerView = findTemplateNode(ast, 'router-view')
      if (!routerView) return content

      const { start, end } = routerView.loc
      const original = content.substring(start.offset, end.offset)

      // 添加 page-content 属性
      let modified = original
      if (!original.includes('page-content')) {
        modified = original.replace('<router-view', '<router-view page-content')
      }

      // 包裹 Layout
      return (
        content.substring(0, start.offset) +
        '<Layout>\n    ' +
        modified +
        '\n  </Layout>' +
        content.substring(end.offset)
      )
    })
  }

  // 4. 检测已安装的功能并触发集成
  // 检测 theme 功能
  const hasTheme = fs.existsSync(path.join(targetDir, 'src/theme'))
  if (hasTheme) {
    const { runIntegrations: themeIntegrations } = await import(
      '../../create-features/theme/index.js'
    )
    await themeIntegrations(targetDir)
  }

  // 检测 i18n 功能
  const hasI18n = fs.existsSync(path.join(targetDir, 'src/i18n'))
  if (hasI18n) {
    const { runIntegrations: i18nIntegrations } = await import(
      '../../create-features/vue-i18n/index.js'
    )
    await i18nIntegrations(targetDir)
  }
}

export default featureHandler
