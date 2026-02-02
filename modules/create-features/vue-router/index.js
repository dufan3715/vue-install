import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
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
 * @param {boolean} options.useUnpluginRouter - 是否启用 unplugin-vue-router
 */
export async function featureHandler(selected, targetDir, options = {}) {
  const { useUnpluginRouter = false } = options

  if (!selected) {
    // 如果未选择，删除 router 目录（如果存在）
    fs.removeSync(path.join(targetDir, 'src/router'))
    return
  }

  // 1. 复制模板文件到目标项目
  const templateDir = getTemplateDir()
  const routerTargetDir = path.join(targetDir, 'src/router')
  fs.copySync(templateDir, routerTargetDir)

  // 2. 添加 vue-router 依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['vue-router'] = `^${await getPackageVersion('vue-router', '4.6.3')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 3. 修改 main.ts - 导入 router 并注册
  const mainTsPath = path.join(targetDir, 'src/main.ts')
  addImport(mainTsPath, {
    defaultImport: 'router',
    moduleSpecifier: '@/router',
  })
  addStatementBefore(mainTsPath, {
    targetPattern: 'app.mount(',
    newStatement: 'app.use(router)',
    targetType: 'call',
  })

  // 4. 修改 vite.config.ts - 添加 AutoImport
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  addArrayElement(viteConfigPath, {
    arrayPath: 'AutoImport.imports',
    element: "'vue-router'",
    position: 'end',
    checkDuplicate: (text) => text.includes("'vue-router'"),
  })

  // 5. 如果启用 unplugin-vue-router
  if (useUnpluginRouter) {
    await applyUnpluginVueRouter(targetDir, packageJson, packageJsonPath)
  }

  // 6. 检测并集成 axios（如果已安装）
  const requestPath = path.join(targetDir, 'src/utils/request.ts')
  if (fs.existsSync(requestPath)) {
    try {
      const axiosModule = await import('../axios/index.js')
      if (axiosModule.runIntegrations) {
        await axiosModule.runIntegrations(targetDir)
      }
    } catch (error) {
      // 如果导入失败，忽略错误（axios 可能未安装）
    }
  }
}

/**
 * 应用 unplugin-vue-router 增强
 * @param {string} targetDir - 目标项目目录
 * @param {object} packageJson - package.json 对象
 * @param {string} packageJsonPath - package.json 路径
 */
async function applyUnpluginVueRouter(targetDir, packageJson, packageJsonPath) {
  // 1. 添加依赖
  packageJson.devDependencies['unplugin-vue-router'] =
    `^${await getPackageVersion('unplugin-vue-router', '0.16.1')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 2. 修改 router/index.ts
  const routerPath = path.join(targetDir, 'src/router/index.ts')
  addImport(routerPath, {
    namedImports: ['routes'],
    moduleSpecifier: 'vue-router/auto-routes',
  })
  removeImport(routerPath, {
    namedImports: ['RouteRecordRaw'],
    moduleSpecifier: 'vue-router',
  })
  // 删除本地 routes 变量声明
  removeDeclaration(routerPath, {
    name: 'routes',
    type: 'variable',
  })
  // 修改 createRouter 中的 routes 参数
  modifyObjectProperty(routerPath, {
    propertyPath: 'createRouter.routes',
    value: "[{ path: '/', redirect: '/home' }, ...routes]",
  })

  // 3. 修改 tsconfig.app.json
  const tsconfigAppPath = path.join(targetDir, 'tsconfig.app.json')
  const tsconfigApp = fs.readJsonSync(tsconfigAppPath)
  if (!tsconfigApp.compilerOptions.types.includes('unplugin-vue-router/client')) {
    tsconfigApp.compilerOptions.types.push('unplugin-vue-router/client')
    fs.writeJsonSync(tsconfigAppPath, tsconfigApp, { spaces: 2 })
  }

  // 4. 修改 vite.config.ts
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  addImport(viteConfigPath, {
    defaultImport: 'VueRouter',
    moduleSpecifier: 'unplugin-vue-router/vite',
  })
  addImport(viteConfigPath, {
    namedImports: ['VueRouterAutoImports'],
    moduleSpecifier: 'unplugin-vue-router',
  })

  const vueRouterOptions = `VueRouter({
      routesFolder: [{ src: 'src/views' }],
      dts: './src/router/typed-router.d.ts',
      exclude: ['**/components/**'],
    })`
  addArrayElement(viteConfigPath, {
    arrayPath: 'plugins',
    element: vueRouterOptions,
    position: 'start',
    checkDuplicate: (text) => text.includes('VueRouter'),
  })

  // 替换 'vue-router' 为 VueRouterAutoImports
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

  // 5. 修改 eslint.config.ts - 添加 definePage 全局变量
  const eslintConfigPath = path.join(targetDir, 'eslint.config.ts')
  const newConfig = `{
    languageOptions: {
      globals: {
        definePage: 'readonly',
      },
    },
  }`
  addArrayElement(eslintConfigPath, {
    arrayPath: 'defineConfig',
    element: newConfig,
    position: 'start',
    checkDuplicate: (text) => text.includes('definePage'),
  })

  // 6. 修改.prettierignore
  const prettierIgnorePath = path.join(targetDir, '.prettierignore')
  fs.appendFileSync(prettierIgnorePath, '\nsrc/router/typed-router.d.ts')
}

export default featureHandler
