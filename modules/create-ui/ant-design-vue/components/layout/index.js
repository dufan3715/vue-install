import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { getPackageVersion } from '../../../../../utils/packageHelpers.js'
import {
  findTemplateNode,
  modifyVueScriptAST,
  modifyVueTemplateAST,
} from '../../../../../utils/tsMorphHelpers.js'
import {
  createFeatureContext,
  hasFeatureMarker,
  renderFeatureMarkers,
} from '../../../../../utils/templateMarkers.js'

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
 * 确保 antd 项目直接依赖 dayjs
 * @description App.vue 需要设置 dayjs 默认语言；pnpm 下不能依赖 antd 的传递依赖
 * @param {string} targetDir - 项目目录
 */
async function ensureDayjsDependency(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  if (!fs.existsSync(packageJsonPath)) return

  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies = packageJson.dependencies || {}
  if (!packageJson.dependencies.dayjs) {
    packageJson.dependencies.dayjs = `^${await getPackageVersion('dayjs', '1.11.23')}`
    fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
  }
}

/**
 * 将 antd 的 a-config-provider 提升到 App.vue（包裹 ProComponentProvider 与 Layout）
 * @param {string} appVuePath - App.vue 路径
 */
function applyAppConfigProvider(appVuePath) {
  if (!fs.existsSync(appVuePath)) return

  let content = fs.readFileSync(appVuePath, 'utf-8')
  if (content.includes('<a-config-provider')) return
  // 新模板已内置全量 ConfigProvider 条件块，由标记处理器按 UI 求值
  if (hasFeatureMarker(appVuePath)) return

  // 1. 补充 imports（已存在则跳过）
  if (!content.includes("from 'ant-design-vue/es/locale/zh_CN'")) {
    content = content.replace(
      /<script setup lang="ts">\n/,
      `<script setup lang="ts">\nimport zhCN from 'ant-design-vue/es/locale/zh_CN'\n`,
    )
  }
  if (!content.includes("from 'ant-design-vue'")) {
    content = content.replace(
      /<script setup lang="ts">\n/,
      `<script setup lang="ts">\nimport { theme } from 'ant-design-vue'\n`,
    )
  }
  if (!content.includes("from 'dayjs'")) {
    content = content.replace(
      /<script setup lang="ts">\n/,
      `<script setup lang="ts">\nimport dayjs from 'dayjs'\nimport 'dayjs/locale/zh-cn'\n`,
    )
  }
  // 2. 补充 provider 所需的响应式变量（i18n/theme 集成会替换对应初始值）
  if (!content.includes('const antdLocale =')) {
    content = content.replace(
      '</script>',
      `\ndayjs.locale('zh-cn')\n\n// i18n:antd-locale\nconst antdLocale = zhCN\n\n// theme:antd-theme\nconst currentTheme = 'light' as 'light' | 'dark'\nconst { darkAlgorithm, defaultAlgorithm } = theme\n</script>`,
    )
  }

  // 3. 使用 a-config-provider 包裹整个模板内容
  const openIndex = content.indexOf('<template>')
  const closeIndex = content.lastIndexOf('</template>')
  if (openIndex !== -1 && closeIndex > openIndex) {
    const start = openIndex + '<template>'.length
    const inner = content
      .slice(start, closeIndex)
      .replace(/^\s*\n/, '')
      .replace(/\s+$/, '')
    const indented = inner
      .split('\n')
      .map((line) => (line.trim() ? `  ${line}` : line))
      .join('\n')

    content =
      content.slice(0, start) +
      `\n  <a-config-provider\n    :locale="antdLocale"\n    :theme="{ algorithm: currentTheme === 'dark' ? darkAlgorithm : defaultAlgorithm }"\n  >\n` +
      indented +
      `\n  </a-config-provider>\n` +
      content.slice(closeIndex)
  }

  fs.writeFileSync(appVuePath, content)
}

/**
 * 清理 App.vue 中仅用于脚手架集成的内部标记，避免生成项目留下无意义注释
 * @param {string} appVuePath - App.vue 路径
 */
function stripAppIntegrationMarkers(appVuePath) {
  if (!fs.existsSync(appVuePath)) return

  const content = fs.readFileSync(appVuePath, 'utf-8')
  const stripped = content.replace(
    /^[ \t]*\/\/ (?:i18n:antd-locale|theme:antd-theme)[ \t]*\r?\n/gm,
    '',
  )
  if (stripped !== content) {
    fs.writeFileSync(appVuePath, stripped)
  }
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

  // 3. 确保 dayjs 直接依赖（App.vue 需要设置默认语言）
  await ensureDayjsDependency(targetDir)

  // 4. 修改 App.vue - 添加 Layout import 并包裹 router-view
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

    // 3.2 AST 修改 template：包裹 router-view
    modifyVueTemplateAST(appVuePath, (ast, content) => {
      const routerView = findTemplateNode(ast, 'router-view')
      if (!routerView) return content

      // 检查是否已经被 Layout 包裹
      if (content.includes('<Layout>')) return content

      const { start, end } = routerView.loc
      const original = content.substring(start.offset, end.offset)
      const lineStart = content.lastIndexOf('\n', start.offset - 1) + 1
      const indent = content.slice(lineStart, start.offset)

      // 整个 router-view 块右移一级，保持与 <Layout> 的父子缩进一致
      const shifted = original
        .split('\n')
        .map((line, index) =>
          line.trim() ? (index === 0 ? `${indent}  ${line}` : `  ${line}`) : line,
        )
        .join('\n')

      return (
        content.substring(0, lineStart) +
        `${indent}<Layout>\n${shifted}\n${indent}</Layout>` +
        content.substring(end.offset)
      )
    })
  }

  // 3.3 将 a-config-provider 提升到 App.vue（需在各功能集成之前，便于 i18n/theme 替换初始值）
  applyAppConfigProvider(appVuePath)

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

  stripAppIntegrationMarkers(appVuePath)

  // 5. 根据项目实际安装的功能清理 Layout 模板中的条件代码
  const features = []
  if (fs.existsSync(path.join(targetDir, 'src/stores/useUserStore.ts'))) features.push('pinia')
  if (fs.existsSync(path.join(targetDir, 'src/theme'))) features.push('theme')
  if (fs.existsSync(path.join(targetDir, 'src/i18n'))) features.push('i18n')
  if (fs.existsSync(path.join(targetDir, 'src/router'))) features.push('vueRouter')

  const context = createFeatureContext({ features })
  renderFeatureMarkers(path.join(layoutTargetDir, 'Header.vue'), context)
  renderFeatureMarkers(path.join(layoutTargetDir, 'index.vue'), context)
}

export default featureHandler
