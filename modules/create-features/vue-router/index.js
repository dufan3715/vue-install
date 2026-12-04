/**
 * @file Vue Router 路由管理模块安装器
 * @description
 * 负责安装 vue-router，配置 unplugin-vue-router 自动文件系统路由、
 * 路由类型生成与自动导入集成，并联动已有的 Axios 拦截器与 Linter 配置，
 * 在没有 authToken 工具时自动生成 fallback 声明以保证独立安装时的构建成功。
 */

import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { resolveAuthTokenModule } from '../../../utils/authTokenHelpers.js'
import { uninstallSkillDoc } from '../../../utils/agentDocs.js'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { hasFeatureMarker } from '../../../utils/templateMarkers.js'
import {
  addArrayElement,
  addImport,
  addStatementBefore,
  modifyObjectProperty,
  removeArrayElement,
  removeDeclaration,
  removeImport,
} from '../../../utils/tsMorphHelpers.js'

/**
 * 获取模板目录路径
 * @returns {string} 模板目录路径
 */
function getTemplateDir() {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  return path.join(currentDir, 'template')
}

/**
 * Vue Router 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 * @param {object} options - 配置选项
 * @param {string} [options.linter='oxc'] - 选择的 Linter 链 ('oxc' 或 'eslint')
 */
export async function featureHandler(selected, targetDir, options = {}) {
  const { linter = 'oxc' } = options

  if (!selected) {
    fs.removeSync(path.join(targetDir, 'src/router'))
    uninstallSkillDoc(targetDir, 'vue-router')
    return
  }

  // 1. 复制模板文件到目标项目
  const templateDir = getTemplateDir()
  const routerTargetDir = path.join(targetDir, 'src/router')
  fs.copySync(templateDir, routerTargetDir)
  // 覆盖安装时清理旧版随模板分发的 README（文档现统一收敛到源码 JSDoc 与 .agents/skills/）
  fs.removeSync(path.join(routerTargetDir, 'README.md'))

  // 检查目标项目中是否有 authToken 模块（支持 ts/tsx/js 多后缀），若无则自动注入安全 fallback
  const hasAuthToken = Boolean(resolveAuthTokenModule(targetDir))
  const routerIndexPath = path.join(routerTargetDir, 'index.ts')
  if (fs.existsSync(routerIndexPath) && !hasAuthToken) {
    let content = fs.readFileSync(routerIndexPath, 'utf-8')
    content = content.replace(
      /import\s*\{\s*getToken,\s*setToken\s*\}\s*from\s*['"]@\/utils\/authToken['"]\n?/g,
      'const getToken = () => null\nconst setToken = (_token: string) => {}\n',
    )
    fs.writeFileSync(routerIndexPath, content)
  }

  // 2. 添加 vue-router 依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['vue-router'] = `^${await getPackageVersion('vue-router', '5.5.1')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 3. 修改 main.ts - 导入 router 并注册
  const mainTsPath = path.join(targetDir, 'src/main.ts')
  const mainSource = fs.existsSync(mainTsPath) ? fs.readFileSync(mainTsPath, 'utf-8') : ''
  const hasRouterIntegration =
    /from ['"](?:@\/|\.\/)router['"]/.test(mainSource) && mainSource.includes('app.use(router)')
  if (fs.existsSync(mainTsPath) && !hasFeatureMarker(mainTsPath) && !hasRouterIntegration) {
    addImport(mainTsPath, {
      defaultImport: 'router',
      moduleSpecifier: '@/router',
    })
    addStatementBefore(mainTsPath, {
      targetPattern: 'app.mount(',
      newStatement: 'app.use(router)',
      targetType: 'call',
    })
  }

  // 4. 修改 router/index.ts 的 import 和 routes 获取方式
  const routerPath = path.join(targetDir, 'src/router/index.ts')
  if (fs.existsSync(routerPath)) {
    addImport(routerPath, {
      namedImports: ['routes'],
      moduleSpecifier: 'vue-router/auto-routes',
    })
    removeImport(routerPath, {
      namedImports: ['RouteRecordRaw'],
      moduleSpecifier: 'vue-router',
    })
    removeDeclaration(routerPath, {
      name: 'routes',
      type: 'variable',
    })
    modifyObjectProperty(routerPath, {
      propertyPath: 'createRouter.routes',
      value: "[{ path: '/', redirect: '/home' }, ...routes]",
    })
  }

  // 5. 修改 vite.config.ts - 注册自动路由插件和 AutoImports
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  if (fs.existsSync(viteConfigPath) && !hasFeatureMarker(viteConfigPath)) {
    addImport(viteConfigPath, {
      defaultImport: 'VueRouter',
      moduleSpecifier: 'vue-router/vite',
    })
    addImport(viteConfigPath, {
      namedImports: ['VueRouterAutoImports'],
      moduleSpecifier: 'vue-router/unplugin',
    })

    const vueRouterOptions = `VueRouter({
      routesFolder: [{ src: 'src/views' }],
      dts: 'src/router/route-map.d.ts',
      exclude: ['**/components/**'],
    })`

    addArrayElement(viteConfigPath, {
      arrayPath: 'plugins',
      element: vueRouterOptions,
      position: 'start',
      checkDuplicate: (text) => text.includes('VueRouter'),
    })

    removeArrayElement(viteConfigPath, {
      arrayPath: 'AutoImport.imports',
      element: "'vue-router'",
    })
    addArrayElement(viteConfigPath, {
      arrayPath: 'AutoImport.imports',
      element: 'VueRouterAutoImports',
      position: 'end',
      checkDuplicate: (text) => text.includes('VueRouterAutoImports'),
    })
  }

  if (linter === 'eslint') {
    const eslintConfigPath = path.join(targetDir, 'eslint.config.ts')
    const newConfig = `{
      languageOptions: {
        globals: {
          definePage: 'readonly',
        },
      },
    }`
    if (fs.existsSync(eslintConfigPath)) {
      addArrayElement(eslintConfigPath, {
        arrayPath: 'defineConfig',
        element: newConfig,
        position: 'start',
        checkDuplicate: (text) => text.includes('definePage'),
      })
    }

    const prettierIgnorePath = path.join(targetDir, '.prettierignore')
    if (fs.existsSync(prettierIgnorePath)) {
      fs.appendFileSync(prettierIgnorePath, '\nsrc/router/route-map.d.ts')
    }
  }

  // 8. 检测并集成 axios（兼容目录与单文件两种格式）
  const requestIndexPath = path.join(targetDir, 'src/utils/request/index.ts')
  const requestFilePath = path.join(targetDir, 'src/utils/request.ts')
  if (fs.existsSync(requestIndexPath) || fs.existsSync(requestFilePath)) {
    try {
      const axiosModule = await import('../axios/index.js')
      if (axiosModule.runIntegrations) {
        await axiosModule.runIntegrations(targetDir)
      }
    } catch (_error) {
      // 忽略未安装错误
    }
  }

  // 9. 反向集成：若 useUserStore 此前因 router 未安装被注入了 null fallback，恢复为真实 import
  // （先装 pinia 后装 router 的独立安装顺序下，登出跳转依赖此恢复，否则永久失效）
  const userStorePath = path.join(targetDir, 'src/stores/useUserStore.ts')
  if (fs.existsSync(userStorePath)) {
    let storeContent = fs.readFileSync(userStorePath, 'utf-8')
    if (storeContent.includes('const router: any = null')) {
      storeContent = storeContent.replace(
        /const router: any = null/g,
        "import router from '@/router'",
      )
      fs.writeFileSync(userStorePath, storeContent)
    }
  }
}

export default featureHandler
