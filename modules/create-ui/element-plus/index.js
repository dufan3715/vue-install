import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { hasFeatureMarker } from '../../../utils/templateMarkers.js'
import { addArrayElement, addImport } from '../../../utils/tsMorphHelpers.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * UI 库信息
 */
export const libraryInfo = {
  name: 'Element Plus',
  description: '基于 Vue 3，面向设计师和开发者的组件库',
}

/**
 * 获取组件模板目录
 * @param {string} componentName - 组件名称
 * @returns {string} 模板目录路径
 */
export function getComponentTemplateDir(componentName) {
  return path.join(__dirname, 'components', componentName)
}

/**
 * 检查是否支持某个组件
 * @param {string} componentName - 组件名称
 * @returns {boolean}
 */
export function hasComponent(componentName) {
  return fs.existsSync(getComponentTemplateDir(componentName))
}

/**
 * 复制组件到目标项目
 * @param {string} componentName - 组件名称
 * @param {string} targetDir - 目标项目目录
 * @param {string} [targetPath] - 目标路径（默认 src/components/{componentName}）
 */
export function copyComponent(componentName, targetDir, targetPath) {
  const templateDir = getComponentTemplateDir(componentName)
  if (!fs.existsSync(templateDir)) {
    return false
  }

  const destDir = targetPath || path.join(targetDir, 'src/components', componentName)
  fs.ensureDirSync(destDir)
  fs.copySync(templateDir, destDir)
  return true
}

/**
 * Element Plus 安装处理器
 * @param {boolean} selected - 是否选择
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) return

  // 1. 添加依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  const hasTailwind = !!(
    (packageJson.dependencies && packageJson.dependencies['tailwindcss']) ||
    (packageJson.devDependencies && packageJson.devDependencies['tailwindcss'])
  )
  // importStyle: 'sass' 强依赖项目已安装 sass，未安装时回退默认（css 按需引入）
  const hasSass = !!(
    (packageJson.dependencies && packageJson.dependencies['sass']) ||
    (packageJson.devDependencies && packageJson.devDependencies['sass'])
  )
  packageJson.dependencies['element-plus'] = `^${await getPackageVersion('element-plus', '2.14.8')}`
  packageJson.dependencies['@element-plus/icons-vue'] =
    `^${await getPackageVersion('@element-plus/icons-vue', '2.3.2')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 2. 配置 unplugin-auto-import 和 unplugin-vue-components 自动导入
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  if (!hasFeatureMarker(viteConfigPath)) {
    addImport(viteConfigPath, {
      namedImports: ['ElementPlusResolver'],
      moduleSpecifier: 'unplugin-vue-components/resolvers',
    })

    // Tailwind 模式禁用按需样式注入（由 element-plus.css 的 @layer 统一承载）；
    // 非 Tailwind 模式按需引入，仅当项目已装 sass 时才用 sass 主题定制
    const componentsResolver = hasTailwind
      ? 'ElementPlusResolver({ importStyle: false })'
      : hasSass
        ? "ElementPlusResolver({ importStyle: 'sass' })"
        : 'ElementPlusResolver()'

    // Element Plus 需要同时配置 AutoImport 和 Components 的 resolvers
    addArrayElement(viteConfigPath, {
      arrayPath: 'AutoImport.resolvers',
      element: hasTailwind
        ? 'ElementPlusResolver({ importStyle: false })'
        : 'ElementPlusResolver()',
      position: 'end',
      checkDuplicate: (text) => text.includes('ElementPlusResolver'),
    })
    addArrayElement(viteConfigPath, {
      arrayPath: 'Components.resolvers',
      element: componentsResolver,
      position: 'end',
      checkDuplicate: (text) => text.includes('ElementPlusResolver'),
    })
  }

  // 3. 配置全局样式引用
  const mainCssPath = path.join(targetDir, 'src/assets/styles/main.css')
  const elCssSrcPath = path.join(__dirname, 'element-plus.css')
  const elCssDestPath = path.join(targetDir, 'src/assets/styles/element-plus.css')

  if (fs.existsSync(elCssSrcPath)) {
    let elCssContent = fs.readFileSync(elCssSrcPath, 'utf-8')
    if (!hasTailwind) {
      // 移除所有 layer 注解 import（含 dark css-vars），退回普通的按需引入
      elCssContent = elCssContent.replace(
        /@import\s+['"]element-plus\/[^'"]+['"]\s+layer\(components\);\s*/g,
        '',
      )
    }
    fs.outputFileSync(elCssDestPath, elCssContent)
  }

  if (fs.existsSync(mainCssPath)) {
    let mainCss = fs.readFileSync(mainCssPath, 'utf-8')

    // 引入 element-plus.css
    if (!mainCss.includes("@import './element-plus.css';")) {
      mainCss = `@import './element-plus.css';\n${mainCss}`
    }

    fs.writeFileSync(mainCssPath, mainCss)
  }

  // 4. 检测并集成 axios（兼容目录与单文件形式）
  const requestIndexPath = path.join(targetDir, 'src/utils/request/index.ts')
  const requestFilePath = path.join(targetDir, 'src/utils/request.ts')
  if (fs.existsSync(requestIndexPath) || fs.existsSync(requestFilePath)) {
    try {
      const axiosModule = await import('../../create-features/axios/index.js')
      if (axiosModule.runIntegrations) {
        await axiosModule.runIntegrations(targetDir)
      }
    } catch (_error) {
      // 忽略未安装错误
    }
  }
}

export default featureHandler
