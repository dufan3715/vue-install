/**
 * @file Pinia 状态管理模块处理器
 * @description
 * 负责 Pinia 依赖安装、main.ts 插件挂载、Vite 自动导入配置（unplugin-auto-import），
 * 以及根据项目中是否存在 vue-router / authToken / api 模块自动清理或适配 useUserStore 模板代码。
 */

import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { resolveAuthTokenModule } from '../../../utils/authTokenHelpers.js'
import { uninstallSkillDoc } from '../../../utils/agentDocs.js'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { hasFeatureMarker } from '../../../utils/templateMarkers.js'
import { addArrayElement, addImport, addStatementBefore } from '../../../utils/tsMorphHelpers.js'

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
 * @param {object} options - 选项
 * @param {boolean} [options.useVueRouter] - 是否使用 vue-router
 */
export async function featureHandler(selected, targetDir, options = {}) {
  if (!selected) {
    fs.removeSync(path.join(targetDir, 'src/stores'))
    uninstallSkillDoc(targetDir, 'pinia')
    return
  }

  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }
  const hasRouter = options.useVueRouter ?? !!deps['vue-router']
  const hasAuthToken = Boolean(resolveAuthTokenModule(targetDir))
  const hasUserApi = fs.existsSync(path.join(targetDir, 'src/api/user.ts'))

  // 1. 复制模板文件到目标项目
  const templateDir = getTemplateDir()
  const storesTargetDir = path.join(targetDir, 'src/stores')
  fs.copySync(templateDir, storesTargetDir)
  // 覆盖安装时清理旧版随模板分发的 README（文档现统一收敛到源码 JSDoc 与 .agents/skills/）
  fs.removeSync(path.join(storesTargetDir, 'README.md'))

  // 动态清理不匹配的 import 依赖，提供类型安全的 fallback 声明
  const userStorePath = path.join(storesTargetDir, 'useUserStore.ts')
  if (fs.existsSync(userStorePath)) {
    let content = fs.readFileSync(userStorePath, 'utf-8')

    if (!hasRouter) {
      content = content.replace(
        /import router from ['"]@\/router['"]\n?/g,
        'const router: any = null\n',
      )
    }

    if (!hasAuthToken) {
      content = content.replace(
        /import\s*\{\s*getToken,\s*removeToken\s*\}\s*from\s*['"]@\/utils\/authToken['"]\n?/g,
        'const getToken = () => null\nconst removeToken = () => {}\n',
      )
    }

    if (!hasUserApi) {
      content = content.replace(
        /import\s*\{\s*fetchUserInfo,\s*httpLogout\s*\}\s*from\s*['"]@\/api\/user['"]\n?/g,
        'const fetchUserInfo = async () => ({ data: {} })\nconst httpLogout = async () => {}\n',
      )
    }

    fs.writeFileSync(userStorePath, content)
  }

  // 2. 添加 pinia 依赖
  packageJson.dependencies['pinia'] = `^${await getPackageVersion('pinia', '4.1.0')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 3. 修改 main.ts - 导入 createPinia 并注册
  const mainTsPath = path.join(targetDir, 'src/main.ts')
  const mainSource = fs.existsSync(mainTsPath) ? fs.readFileSync(mainTsPath, 'utf-8') : ''
  const hasPiniaIntegration =
    mainSource.includes('createPinia') && mainSource.includes('app.use(createPinia())')
  if (fs.existsSync(mainTsPath) && !hasFeatureMarker(mainTsPath) && !hasPiniaIntegration) {
    addImport(mainTsPath, {
      namedImports: ['createPinia'],
      moduleSpecifier: 'pinia',
    })
    addStatementBefore(mainTsPath, {
      targetPattern: 'app.mount(',
      newStatement: 'app.use(createPinia())',
      targetType: 'call',
    })
  }

  // 4. 修改 vite.config.ts - 添加 AutoImport
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  if (fs.existsSync(viteConfigPath) && !hasFeatureMarker(viteConfigPath)) {
    addArrayElement(viteConfigPath, {
      arrayPath: 'AutoImport.imports',
      element: "'pinia'",
      position: 'end',
      checkDuplicate: (text) => text.includes("'pinia'"),
    })
  }
}

export default featureHandler
