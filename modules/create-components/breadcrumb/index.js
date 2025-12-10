import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

/**
 * 获取模板目录路径
 * @param {string} uiLibrary - UI 库名称
 * @param {string} componentName - 组件名称
 * @returns {string} 模板目录路径
 */
function getTemplateDir(uiLibrary, componentName) {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  return path.join(currentDir, uiLibrary, componentName)
}

/**
 * 功能信息
 */
export const featureInfo = {
  name: 'Breadcrumb 面包屑',
  value: 'breadcrumb',
  description: '创建基于路由的面包屑导航组件',
}

/**
 * 支持的 UI 库列表
 */
export const supportedUILibraries = ['ant-design-vue']

/**
 * Breadcrumb 组件处理器
 * @param {string|null} uiLibrary - UI 库名称
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(uiLibrary, targetDir) {
  // 如果没有选择 UI 库或不支持的 UI 库，不安装
  if (!uiLibrary || !supportedUILibraries.includes(uiLibrary)) {
    return
  }

  // 从 Breadcrumb/ 子文件夹复制
  const templateDir = getTemplateDir(uiLibrary, 'Breadcrumb')
  if (!fs.existsSync(templateDir)) {
    return
  }

  // 复制到 src/components/Breadcrumb/
  const targetComponentDir = path.join(targetDir, 'src/components/Breadcrumb')
  fs.ensureDirSync(targetComponentDir)
  fs.copySync(templateDir, targetComponentDir)
}

export default featureHandler
