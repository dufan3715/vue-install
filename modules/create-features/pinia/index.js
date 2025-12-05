import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { addImport, addStatementBefore, addArrayElement } from '../../../utils/tsMorphHelpers.js'
import { getPackageVersion } from '../../../utils/packageHelpers.js'

/**
 * 获取模板目录路径
 * @returns {string} 模板目录路径
 */
function getTemplateDir() {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  return path.join(currentDir, 'template')
}

/**
 * Pinia 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) {
    // 如果未选择，删除 stores 目录（如果存在）
    fs.removeSync(path.join(targetDir, 'src/stores'))
    return
  }

  // 1. 复制模板文件到目标项目
  const templateDir = getTemplateDir()
  const storesTargetDir = path.join(targetDir, 'src/stores')
  fs.copySync(templateDir, storesTargetDir)

  // 2. 添加 pinia 依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['pinia'] = `^${await getPackageVersion('pinia', '3.0.4')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 3. 修改 main.ts - 导入 createPinia 并注册
  const mainTsPath = path.join(targetDir, 'src/main.ts')
  addImport(mainTsPath, {
    namedImports: ['createPinia'],
    moduleSpecifier: 'pinia',
    referenceImport: 'vue',
    position: 'before',
  })
  addStatementBefore(mainTsPath, {
    targetPattern: 'app.mount(',
    newStatement: 'app.use(createPinia())',
    targetType: 'call',
  })

  // 4. 修改 vite.config.ts - 添加 AutoImport
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  addArrayElement(viteConfigPath, {
    arrayPath: 'AutoImport.imports',
    element: "'pinia'",
    position: 'end',
    checkDuplicate: (text) => text.includes("'pinia'"),
  })
}

export default featureHandler
