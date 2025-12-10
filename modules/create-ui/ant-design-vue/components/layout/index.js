import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  findTemplateNode,
  modifyVueScriptAST,
  modifyVueTemplateAST,
} from '../../../../../utils/tsMorphHelpers.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * 组件信息
 */
export const featureInfo = {
  name: 'Layout 布局',
  value: 'layout',
  description: '创建带侧边栏和头部的布局组件',
}

/**
 * Layout 组件处理器
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(targetDir) {
  const layoutTargetDir = path.join(targetDir, 'src/components/Layout')

  // 1. 复制 Layout 模板
  fs.ensureDirSync(layoutTargetDir)
  // 复制当前目录下的 .vue 文件
  const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.vue'))
  for (const file of files) {
    fs.copySync(path.join(__dirname, file), path.join(layoutTargetDir, file))
  }

  // 2. 复制 Breadcrumb 组件（如果存在）
  const breadcrumbDir = path.join(__dirname, '../breadcrumb')
  if (fs.existsSync(breadcrumbDir)) {
    const breadcrumbTargetDir = path.join(targetDir, 'src/components/Breadcrumb')
    fs.ensureDirSync(breadcrumbTargetDir)
    const breadcrumbFiles = fs.readdirSync(breadcrumbDir).filter((f) => f.endsWith('.vue'))
    for (const file of breadcrumbFiles) {
      fs.copySync(path.join(breadcrumbDir, file), path.join(breadcrumbTargetDir, file))
    }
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
      const routerView = findTemplateNode(ast, 'router-view')
      if (!routerView) return content

      // 检查是否已经被 Layout 包裹
      if (content.includes('<Layout>')) return content

      const { start, end } = routerView.loc
      const original = content.substring(start.offset, end.offset)

      let modified = original
      if (!original.includes('page-content')) {
        modified = original.replace('<router-view', '<router-view page-content')
      }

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
  const hasTheme = fs.existsSync(path.join(targetDir, 'src/theme'))
  if (hasTheme) {
    try {
      const { runIntegrations } = await import('../../../../create-features/theme/index.js')
      await runIntegrations(targetDir)
    } catch {
      // 忽略
    }
  }

  const hasI18n = fs.existsSync(path.join(targetDir, 'src/i18n'))
  if (hasI18n) {
    try {
      const { runIntegrations } = await import('../../../../create-features/vue-i18n/index.js')
      await runIntegrations(targetDir)
    } catch {
      // 忽略
    }
  }
}

export default featureHandler

