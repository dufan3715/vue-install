import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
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
  packageJson.dependencies['element-plus'] = `^${await getPackageVersion('element-plus', '2.11.7')}`
  packageJson.dependencies['@element-plus/icons-vue'] =
    `^${await getPackageVersion('@element-plus/icons-vue', '2.3.2')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 2. 配置 unplugin-auto-import 和 unplugin-vue-components 自动导入
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  addImport(viteConfigPath, {
    namedImports: ['ElementPlusResolver'],
    moduleSpecifier: 'unplugin-vue-components/resolvers',
  })

  // Element Plus 需要同时配置 AutoImport 和 Components 的 resolvers
  addArrayElement(viteConfigPath, {
    arrayPath: 'AutoImport.resolvers',
    element: 'ElementPlusResolver()',
    position: 'end',
    checkDuplicate: (text) => text.includes('ElementPlusResolver'),
  })
  addArrayElement(viteConfigPath, {
    arrayPath: 'Components.resolvers',
    element: "ElementPlusResolver({ importStyle: 'sass' })",
    position: 'end',
    checkDuplicate: (text) => text.includes('ElementPlusResolver'),
  })

  // 3. 检测并集成 axios（如果已安装）
  const requestPath = path.join(targetDir, 'src/utils/request/index.ts')
  if (fs.existsSync(requestPath)) {
    try {
      const axiosModule = await import('../../create-features/axios/index.js')
      if (axiosModule.runIntegrations) {
        await axiosModule.runIntegrations(targetDir)
      }
    } catch (error) {
      // 如果导入失败，忽略错误（axios 可能未安装）
    }
  }
}

export default featureHandler
