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
 * @param {string} options.linter - 选择的 Linter 链 ('oxc' 或 'eslint')
 */
export async function featureHandler(selected, targetDir, options = {}) {
  const { linter = 'oxc' } = options

  if (!selected) {
    // 如果未选择，删除 router 目录（如果存在）
    fs.removeSync(path.join(targetDir, 'src/router'))
    return
  }

  // 1. 复制模板文件到目标项目
  const templateDir = getTemplateDir()
  const routerTargetDir = path.join(targetDir, 'src/router')
  fs.copySync(templateDir, routerTargetDir)

  // 2. 添加 vue-router 依赖 (Vue Router 5 支持文件系统路由)
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['vue-router'] = `^${await getPackageVersion('vue-router', '5.0.4')}`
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

  // 4. 修改 router/index.ts 的 import 和 routes 获取方式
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

  // 5. 修改 vite.config.ts - 注册自动路由插件和 AutoImports
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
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
  // 插入插件 (尽量将其排在 vue() 等基础插件前面)
  addArrayElement(viteConfigPath, {
    arrayPath: 'plugins',
    element: vueRouterOptions,
    position: 'start',
    checkDuplicate: (text) => text.includes('VueRouter'),
  })

  // 把原有的 'vue-router' 从 AutoImports 删除，加上新的 VueRouterAutoImports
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

  if (linter === 'eslint') {
    // 6. 修改 eslint.config.ts - 添加 definePage 全局变量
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

    // 7. 修改 .prettierignore
    const prettierIgnorePath = path.join(targetDir, '.prettierignore')
    if (fs.existsSync(prettierIgnorePath)) {
      fs.appendFileSync(prettierIgnorePath, '\nsrc/router/route-map.d.ts')
    }
  }

  // 8. 检测并集成 axios（如果已安装）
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

export default featureHandler
