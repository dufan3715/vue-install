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
  name: 'LocaleSwitcher 语言切换',
  value: 'locale-switcher',
  description: '创建多语言切换下拉组件',
}

/**
 * 支持的 UI 库列表
 */
export const supportedUILibraries = ['ant-design-vue']

/**
 * LocaleSwitcher 组件处理器
 * @param {string|null} uiLibrary - UI 库名称
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(uiLibrary, targetDir) {
  if (!uiLibrary || !supportedUILibraries.includes(uiLibrary)) {
    return
  }

  // 从 LocaleSwitcher/ 子文件夹复制
  const templateDir = getTemplateDir(uiLibrary, 'LocaleSwitcher')
  if (!fs.existsSync(templateDir)) {
    return
  }

  const targetComponentDir = path.join(targetDir, 'src/components/LocaleSwitcher')
  fs.ensureDirSync(targetComponentDir)
  fs.copySync(templateDir, targetComponentDir)
}

export default featureHandler
