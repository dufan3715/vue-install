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
  name: 'Ant Design Vue',
  description: '这里是 Ant Design 的 Vue 实现，开发和服务于企业级后台产品。',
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
 * 向 pnpm-workspace.yaml 的 allowBuilds 白名单追加条目（幂等）
 * pnpm v10 默认忽略依赖的 install 脚本，已知无害的脚本需显式放行，
 * 否则用户 pnpm install 时会看到 ERR_PNPM_IGNORED_BUILDS 警告
 * @param {string} targetDir - 目标项目目录
 * @param {string} packageName - 需要放行构建脚本的包名
 */
function allowBuildScript(targetDir, packageName) {
  // Monorepo 中 targetDir 是 apps/pc，需要向上找到仓库根的 pnpm-workspace.yaml
  let workspacePath = null
  let currentDir = path.resolve(targetDir)
  while (true) {
    const candidate = path.join(currentDir, 'pnpm-workspace.yaml')
    if (fs.existsSync(candidate)) {
      workspacePath = candidate
      break
    }
    const parentDir = path.dirname(currentDir)
    if (parentDir === currentDir) break
    currentDir = parentDir
  }
  if (!workspacePath) return

  const lines = fs.readFileSync(workspacePath, 'utf-8').split('\n')
  const blockStart = lines.findIndex((line) => /^allowBuilds:\s*$/.test(line))

  // 已放行则跳过（幂等）
  const alreadyAllowed = lines.some((line) =>
    new RegExp(`^\\s+${packageName}: true\\s*$`).test(line),
  )
  if (alreadyAllowed) return

  if (blockStart === -1) {
    // 无 allowBuilds 块时新建
    fs.writeFileSync(
      workspacePath,
      `${lines.join('\n').trimEnd()}\n\nallowBuilds:\n  ${packageName}: true\n`,
    )
    return
  }

  // 在 allowBuilds 块的最后一条缩进条目行后插入
  let insertAt = blockStart
  for (let i = blockStart + 1; i < lines.length; i++) {
    if (/^\s+\S/.test(lines[i])) insertAt = i
    else break
  }
  lines.splice(insertAt + 1, 0, `  ${packageName}: true`)
  fs.writeFileSync(workspacePath, lines.join('\n'))
}

/**
 * Ant Design Vue 安装处理器
 * @param {boolean} selected - 是否选择
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) return

  // 1. 添加依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['ant-design-vue'] =
    `^${await getPackageVersion('ant-design-vue', '4.2.6')}`
  packageJson.dependencies['@ant-design/icons-vue'] =
    `^${await getPackageVersion('@ant-design/icons-vue', '7.0.1')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // ant-design-vue 经 @simonwep/pickr 引入 core-js，其 postinstall 会被 pnpm v10
  // 默认忽略并警告用户；core-js 的 postinstall 只输出赞助信息，无害，直接放行
  allowBuildScript(targetDir, 'core-js')

  // 2. 配置 unplugin-vue-components 自动导入
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  if (!hasFeatureMarker(viteConfigPath)) {
    addImport(viteConfigPath, {
      namedImports: ['AntDesignVueResolver'],
      moduleSpecifier: 'unplugin-vue-components/resolvers',
    })
    addArrayElement(viteConfigPath, {
      arrayPath: 'Components.resolvers',
      element: 'AntDesignVueResolver({ importStyle: false })',
      position: 'end',
      checkDuplicate: (text) => text.includes('AntDesignVueResolver'),
    })
  }

  // 3. 检测并集成 axios（如果已安装）
  const requestIndexPath = path.join(targetDir, 'src/utils/request/index.ts')
  const requestPath = path.join(targetDir, 'src/utils/request.ts')
  if (fs.existsSync(requestIndexPath) || fs.existsSync(requestPath)) {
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
