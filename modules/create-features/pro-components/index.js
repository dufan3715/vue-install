/**
 * @file Pro 高级组件安装器（ProForm / ProTable）
 * @description
 * 按项目已安装的基础 UI 库，安装对应的 @qin-ui/*-pro 包：
 * - 写入依赖、在 App.vue 根部包裹 ProComponentProvider
 * - 创建流程完成后由 create-app 自动执行一次精确版本的 init-ai
 * - 独立补装不自动执行，由使用方按需手动执行
 * 支持创建流程、独立菜单补装与 monorepo 子应用。
 */

import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { getLatestPackageVersion } from '../../../utils/packageHelpers.js'
import { modifyVueScriptAST } from '../../../utils/tsMorphHelpers.js'
import { hasFeatureMarker } from '../../../utils/templateMarkers.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * UI 库与 Pro 组件包映射
 * @type {Record<string, { package: string, version: string, hasTable: boolean, label: string }>}
 */
export const PRO_PACKAGES = {
  'ant-design-vue': {
    package: '@qin-ui/antd-vue-pro',
    version: '2.7.0',
    hasTable: true,
    label: 'Ant Design Vue',
  },
  'antdv-next': {
    package: '@qin-ui/antdv-next-pro',
    version: '1.7.0',
    hasTable: true,
    label: 'Antdv Next',
  },
  '@antdv-next/mobile': {
    package: '@qin-ui/antdv-next-mobile-pro',
    version: '0.1.0',
    hasTable: false,
    label: 'Antdv Next Mobile',
  },
  'element-plus': {
    package: '@qin-ui/element-plus-pro',
    version: '1.5.0',
    hasTable: true,
    label: 'Element Plus',
  },
  vant: {
    package: '@qin-ui/vant-pro',
    version: '2.0.0',
    hasTable: false,
    label: 'Vant',
  },
}

/**
 * UI 库目录名与 npm 包名差异的归一化映射
 * @type {Record<string, string>}
 */
const UI_LIBRARY_ALIASES = {
  'antdv-next-mobile': '@antdv-next/mobile',
}

/**
 * 归一化 UI 库标识
 * @param {string} uiLibrary - UI 库标识
 * @returns {string} 归一化后的标识
 */
function normalizeUILibrary(uiLibrary) {
  return UI_LIBRARY_ALIASES[uiLibrary] || uiLibrary
}

/**
 * 根据 UI 库标识获取 Pro 组件包信息
 * @param {string|string[]} uiLibrary - UI 库标识（可为数组）
 * @returns {{ package: string, version: string, hasTable: boolean, label: string }|null}
 */
export function getProPackageInfo(uiLibrary) {
  if (Array.isArray(uiLibrary)) {
    for (const item of uiLibrary) {
      const info = PRO_PACKAGES[normalizeUILibrary(item)]
      if (info) return info
    }
    return null
  }
  return PRO_PACKAGES[normalizeUILibrary(uiLibrary)] || null
}

/**
 * 从项目中检测已安装的基础 UI 库
 * @param {string} targetDir - 项目目录
 * @returns {string|null} UI 库标识
 */
export function detectUILibrary(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  if (!fs.existsSync(packageJsonPath)) return null

  const packageJson = fs.readJsonSync(packageJsonPath)
  const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }

  if (deps['ant-design-vue']) return 'ant-design-vue'
  if (deps['antdv-next']) return 'antdv-next'
  if (deps['@antdv-next/mobile']) return '@antdv-next/mobile'
  if (deps['element-plus']) return 'element-plus'
  if (deps['vant']) return 'vant'
  return null
}

/**
 * 在 App.vue 根部包裹 ProComponentProvider
 * @param {string} targetDir - 项目目录
 * @param {string} packageName - Pro 组件包名
 * @returns {void}
 */
function applyProvider(targetDir, packageName) {
  const appVuePath = path.join(targetDir, 'src/App.vue')
  if (!fs.existsSync(appVuePath)) return

  let content = fs.readFileSync(appVuePath, 'utf-8')
  if (content.includes('<ProComponentProvider')) return
  // 新模板已内置 Pro Provider 条件块，由标记处理器按 ui/pro 求值
  if (hasFeatureMarker(appVuePath)) return

  modifyVueScriptAST(appVuePath, (sourceFile) => {
    const hasImport = sourceFile.getImportDeclarations().some((imp) => {
      return imp.getModuleSpecifierValue() === packageName
    })
    if (!hasImport) {
      sourceFile.addImportDeclaration({
        namedImports: ['ProComponentProvider'],
        moduleSpecifier: packageName,
      })
    }
  })

  content = fs.readFileSync(appVuePath, 'utf-8')
  // ts-morph 改写 import 时会补分号；统一去掉，保持与 Prettier/Oxfmt 默认风格一致
  content = content.replace(/^(\s*import\s[^\n]*?);$/gm, '$1')

  // 已有 a-config-provider 时，ProComponentProvider 必须插到其内部（Config 在外层）
  const configMatch = content.match(/<a-config-provider\b[^>]*>/)
  if (configMatch) {
    const openEnd = configMatch.index + configMatch[0].length
    const closeStart = content.lastIndexOf('</a-config-provider>')
    if (closeStart > openEnd) {
      const inner = content
        .slice(openEnd, closeStart)
        .replace(/^\s*\n/, '')
        .replace(/\s+$/, '')
      const indented = inner
        .split('\n')
        .map((line) => (line.trim() ? `  ${line}` : line))
        .join('\n')

      const wrapped = `\n    <ProComponentProvider>\n${indented}\n    </ProComponentProvider>\n  `
      fs.writeFileSync(
        appVuePath,
        `${content.slice(0, openEnd)}${wrapped}${content.slice(closeStart)}`,
        'utf-8',
      )
      return
    }
  }

  const openTag = '<template>'
  const openIndex = content.indexOf(openTag)
  const closeIndex = content.lastIndexOf('</template>')
  if (openIndex === -1 || closeIndex === -1 || closeIndex < openIndex) return

  const start = openIndex + openTag.length
  const inner = content
    .slice(start, closeIndex)
    .replace(/^\s*\n/, '\n')
    .replace(/\s+$/, '')
  const indented = inner
    .split('\n')
    .map((line) => (line.trim() ? `  ${line}` : line))
    .join('\n')

  const wrapped = `\n  <ProComponentProvider>${indented}\n  </ProComponentProvider>\n`
  fs.writeFileSync(
    appVuePath,
    `${content.slice(0, start)}${wrapped}${content.slice(closeIndex)}`,
    'utf-8',
  )
}

/**
 * Pro 高级组件功能处理器
 * @param {boolean} selected - 是否启用
 * @param {string} targetDir - 目标项目目录
 * @param {object} [options] - 选项
 * @param {string} [options.uiLibrary] - 已选 UI 库（不传则自动检测）
 * @returns {Promise<{ packageName: string, uiLibrary: string }|null>}
 */
export async function featureHandler(selected, targetDir, options = {}) {
  if (!selected) return null

  const uiLibrary = normalizeUILibrary(options.uiLibrary || detectUILibrary(targetDir))
  if (!uiLibrary) {
    throw new Error(
      '未检测到基础 UI 库，Pro 高级组件需要先安装 Ant Design Vue / Antdv Next / Antdv Next Mobile / Element Plus / Vant 之一',
    )
  }

  const info = PRO_PACKAGES[uiLibrary]
  if (!info) {
    throw new Error(`UI 库 ${uiLibrary} 暂无对应的 Pro 高级组件包`)
  }

  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  if (!packageJson.dependencies) {
    packageJson.dependencies = {}
  }

  const version = await getLatestPackageVersion(info.package, info.version)
  packageJson.dependencies[info.package] = `^${version}`

  applyProvider(targetDir, info.package)

  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  return { packageName: info.package, uiLibrary }
}

export default featureHandler
