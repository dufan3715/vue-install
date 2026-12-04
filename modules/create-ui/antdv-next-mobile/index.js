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
  name: 'Antdv Next Mobile',
  description: '基于 antdv-next 设计体系的 Vue 3 移动端组件库（官方 mobile 版）。',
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
 * 写入移动端 viewport 并追加 iOS 触摸事件优化属性
 * 不设置 maximum-scale / user-scalable：禁止缩放违反 WCAG 1.4.4，
 * viewport-fit=cover 保留以适配刘海屏与安全区
 * @param {string} targetDir - 目标项目目录
 */
function applyMobileViewport(targetDir) {
  const indexHtmlPath = path.join(targetDir, 'index.html')
  if (!fs.existsSync(indexHtmlPath)) return

  let indexHtml = fs.readFileSync(indexHtmlPath, 'utf-8')
  const viewportMetaContent = 'width=device-width, initial-scale=1.0, viewport-fit=cover'
  const viewportMetaRegex = /<meta\s+name=["']viewport["'][^>]*>/i
  if (viewportMetaRegex.test(indexHtml)) {
    indexHtml = indexHtml.replace(
      viewportMetaRegex,
      `<meta name="viewport" content="${viewportMetaContent}">`,
    )
  } else {
    indexHtml = indexHtml.replace(
      '<head>',
      `<head><meta name="viewport" content="${viewportMetaContent}">`,
    )
  }

  // body 标签可能带有既有属性，用正则兼容（仅当尚未设置 ontouchstart 时追加）
  if (!/ontouchstart/.test(indexHtml)) {
    indexHtml = indexHtml.replace(/<body(\s[^>]*)?>/i, (match, attrs = '') => {
      return `<body${attrs} ontouchstart="">`
    })
  }

  fs.writeFileSync(indexHtmlPath, indexHtml)
}

/**
 * 把移动端组件的全局组件类型声明接入 tsconfig（Volar 模板类型提示）
 * @param {string} targetDir - 目标项目目录
 */
function applyGlobalComponentTypes(targetDir) {
  const tsconfigAppPath = path.join(targetDir, 'tsconfig.app.json')
  if (!fs.existsSync(tsconfigAppPath)) return

  try {
    const tsconfig = fs.readJsonSync(tsconfigAppPath)
    tsconfig.compilerOptions = tsconfig.compilerOptions || {}
    const types = Array.isArray(tsconfig.compilerOptions.types)
      ? tsconfig.compilerOptions.types
      : []
    if (types.includes('@antdv-next/mobile/global')) return

    tsconfig.compilerOptions.types = [...types, '@antdv-next/mobile/global']
    fs.writeJsonSync(tsconfigAppPath, tsconfig, { spaces: 2 })
  } catch {
    // tsconfig 含注释（JSONC）或结构异常时跳过类型注入，不阻断安装流程
  }
}

/**
 * Antdv Next Mobile 安装处理器
 * @param {boolean} selected - 是否选择
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) return

  // 1. 添加依赖（resolver 随主包发布，无需额外安装独立 resolver 包）
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['@antdv-next/mobile'] =
    `^${await getPackageVersion('@antdv-next/mobile', '0.2.0')}`
  // 组件库内部依赖 @antdv-next/icons；业务代码直接引入图标时也需显式声明
  packageJson.dependencies['@antdv-next/icons'] =
    `^${await getPackageVersion('@antdv-next/icons', '1.1.2')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 2. 配置 unplugin-vue-components 自动导入（am-* 组件 + 组件自带样式）
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  if (!hasFeatureMarker(viteConfigPath)) {
    addImport(viteConfigPath, {
      namedImports: ['AntdvNextMobileResolver'],
      moduleSpecifier: '@antdv-next/mobile/resolver',
    })

    addArrayElement(viteConfigPath, {
      arrayPath: 'Components.resolvers',
      element: 'AntdvNextMobileResolver()',
      position: 'end',
      checkDuplicate: (text) => text.includes('AntdvNextMobileResolver'),
    })
  }

  // 3. 移动端视口与全局组件类型
  applyMobileViewport(targetDir)
  applyGlobalComponentTypes(targetDir)

  // 4. 移动端全屏使用 dvh，避免移动浏览器地址栏收放导致的 100vh 溢出
  const mainCssPath = path.join(targetDir, 'src/assets/styles/main.css')
  if (fs.existsSync(mainCssPath)) {
    const mainCss = fs.readFileSync(mainCssPath, 'utf-8')
    fs.writeFileSync(
      mainCssPath,
      mainCss.replace(/(min-height|height)\s*:\s*(\d+)vh/gi, '$1: $2dvh'),
    )
  }

  // 5. 检测并集成 axios（兼容目录与单文件形式）
  const requestIndexPath = path.join(targetDir, 'src/utils/request/index.ts')
  const requestFilePath = path.join(targetDir, 'src/utils/request.ts')
  if (fs.existsSync(requestIndexPath) || fs.existsSync(requestFilePath)) {
    try {
      const axiosModule = await import('../../create-features/axios/index.js')
      if (axiosModule.runIntegrations) {
        await axiosModule.runIntegrations(targetDir)
      }
    } catch (_error) {
      // 如果导入失败，忽略错误（axios 可能未安装）
    }
  }
}

export default featureHandler
