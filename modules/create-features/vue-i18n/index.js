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
 * Vue I18n 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) {
    // 如果未选择，删除 i18n 目录（如果存在）
    fs.removeSync(path.join(targetDir, 'src/i18n'))
    return
  }

  // 1. 复制模板文件到目标项目
  const templateDir = getTemplateDir()
  const i18nTargetDir = path.join(targetDir, 'src/i18n')
  fs.copySync(templateDir, i18nTargetDir)

  // 2. 添加 vue-i18n 依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['vue-i18n'] = `^${await getPackageVersion('vue-i18n', '11.1.12')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 3. 修改 vite.config.ts - 添加 AutoImport
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  addArrayElement(viteConfigPath, {
    arrayPath: 'AutoImport.imports',
    element: "'vue-i18n'",
    position: 'end',
    checkDuplicate: (text) => text.includes("'vue-i18n'"),
  })

  // 4. 修改 main.ts - 添加 i18n 插件
  const mainTsPath = path.join(targetDir, 'src/main.ts')
  addImport(mainTsPath, {
    defaultImport: 'i18n',
    moduleSpecifier: '@/i18n',
  })
  addStatementBefore(mainTsPath, {
    targetPattern: 'app.mount(',
    newStatement: 'app.use(i18n)',
    targetType: 'call',
  })

  // 5. 添加 VSCode i18n-ally 扩展推荐
  const vscodeExtensionsPath = path.join(targetDir, '.vscode/extensions.json')
  if (fs.existsSync(vscodeExtensionsPath)) {
    const vscodeExtensions = fs.readJsonSync(vscodeExtensionsPath)
    if (!vscodeExtensions.recommendations.includes('lokalise.i18n-ally')) {
      vscodeExtensions.recommendations.push('lokalise.i18n-ally')
      fs.writeJsonSync(vscodeExtensionsPath, vscodeExtensions, { spaces: 2 })
    }
  }
}

export default featureHandler
