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
  name: 'Antdv Next',
  description: '基于 Ant Design Vue 的现代化组件库衍生版。',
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
 * Antdv Next 安装处理器
 * @param {boolean} selected - 是否选择
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) return

  // 1. 添加依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['antdv-next'] = `^${await getPackageVersion('antdv-next', '1.8.3')}`
  packageJson.dependencies['@antdv-next/icons'] =
    `^${await getPackageVersion('@antdv-next/icons', '1.1.2')}`
  packageJson.devDependencies['@antdv-next/auto-import-resolver'] =
    `^${await getPackageVersion('@antdv-next/auto-import-resolver', '1.2.0')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 2. 配置 unplugin-vue-components 自动导入
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')

  if (!hasFeatureMarker(viteConfigPath)) {
    addImport(viteConfigPath, {
      namedImports: ['AntdvNextResolver'],
      moduleSpecifier: '@antdv-next/auto-import-resolver',
    })

    addArrayElement(viteConfigPath, {
      arrayPath: 'Components.resolvers',
      element: 'AntdvNextResolver()',
      position: 'end',
      checkDuplicate: (text) => text.includes('AntdvNextResolver'),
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
