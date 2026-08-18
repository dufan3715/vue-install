/**
 * @file Axios 功能安装处理器
 * @description
 * 负责将 Axios 请求封装模板注入目标项目，并自动检测 UI 库（Ant Design Vue、Element Plus、Vant）、
 * 路由（vue-router）与鉴权 Token（authToken）等关联模块，执行 AST 级的无缝联动集成。
 */

import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { Project, SyntaxKind } from 'ts-morph'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { addImport } from '../../../utils/tsMorphHelpers.js'

/**
 * 获取模板目录路径
 * @returns {string} 模板目录路径
 */
function getTemplateDir() {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  return path.join(currentDir, 'template')
}

/**
 * 检测 UI 库类型
 * @param {string} targetDir - 目标项目目录
 * @returns {string|null} UI 库名称
 */
function detectUILibrary(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  if (!fs.existsSync(packageJsonPath)) return null

  const packageJson = fs.readJsonSync(packageJsonPath)
  const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }

  if (deps['ant-design-vue']) return 'ant-design-vue'
  if (deps['element-plus']) return 'element-plus'
  if (deps['vant']) return 'vant'
  return null
}

/**
 * 检测是否安装了 vue-router
 * @param {string} targetDir - 目标项目目录
 * @returns {boolean}
 */
function hasVueRouter(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  if (!fs.existsSync(packageJsonPath)) return false

  const packageJson = fs.readJsonSync(packageJsonPath)
  const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }
  return !!deps['vue-router']
}

/**
 * 检测是否存在 getToken 方法
 * @param {string} targetDir - 目标项目目录
 * @returns {boolean}
 */
function hasGetToken(targetDir) {
  const authTokenPath = path.join(targetDir, 'src/utils/authToken.ts')
  if (fs.existsSync(authTokenPath)) {
    const content = fs.readFileSync(authTokenPath, 'utf-8')
    return content.includes('getToken') || content.includes('export function getToken')
  }
  return false
}

/**
 * UI 库特定的错误提示代码片段
 */
const onErrorNotificationSnippets = {
  'ant-design-vue': `notification.error({
      description: message,
      message: 'Error',
    })`,
  'element-plus': `ElNotification.error({
      title: 'Error',
      message,
    })`,
  vant: `showToast({
      message,
      type: 'fail',
    })`,
}

/**
 * 401 处理逻辑（独立抽离）
 * @param {boolean} hasRouter - 是否安装了 router
 * @returns {string} 401 处理代码片段
 */
function get401HandlerSnippet(hasRouter) {
  if (!hasRouter) {
    return '// router not available'
  }
  return `router.replace({
        path: '/login',
        query: { redirect: encodeURIComponent(window.location.href) },
      })`
}

/**
 * 生成完整的 onError 函数体
 * @param {string} uiLibrary - UI 库名称
 * @param {boolean} hasRouter - 是否安装了 router
 * @returns {string} onError 函数体代码
 */
function generateOnErrorBody(uiLibrary, hasRouter) {
  const notificationSnippet =
    onErrorNotificationSnippets[uiLibrary] || 'console.error("Request error:", error)'

  const handler401 = get401HandlerSnippet(hasRouter)

  return `{
    const { response, status } = error
    const message = response?.data?.message || error.message || '网络请求异常'
    if (status === 401 || response?.data?.code === 401) {
      cancelRequest()
      ${handler401}
    }
    ${notificationSnippet}
  }`
}

/**
 * 生成 configRewrite 代码片段（保留调用方显式传入的 Authorization）
 * @returns {string} configRewrite 函数代码
 */
function generateConfigRewriteSnippet() {
  return `(config) => {
    const token = getToken()
    if (token && config.headers) {
      const hasAuth =
        Boolean(config.headers['Authorization']) ||
        (typeof config.headers.get === 'function' && Boolean(config.headers.get('Authorization')))
      if (!hasAuth) {
        if (typeof config.headers.set === 'function') {
          config.headers.set('Authorization', \`Bearer \${token}\`)
        } else {
          config.headers['Authorization'] = \`Bearer \${token}\`
        }
      }
    }
    return config
  }`
}

/**
 * 更新 request/index.ts 文件，集成检测到的依赖
 * @param {string} targetDir - 目标项目目录
 */
function updateRequestFile(targetDir) {
  const requestPath = path.join(targetDir, 'src/utils/request/index.ts')
  if (!fs.existsSync(requestPath)) return

  const uiLibrary = detectUILibrary(targetDir)
  const hasRouter = hasVueRouter(targetDir)
  const hasToken = hasGetToken(targetDir)

  // 1. 处理 UI 库的 notification/toast 导入
  if (uiLibrary === 'ant-design-vue') {
    addImport(requestPath, {
      namedImports: ['notification'],
      moduleSpecifier: 'ant-design-vue',
    })
  } else if (uiLibrary === 'element-plus') {
    addImport(requestPath, {
      namedImports: ['ElNotification'],
      moduleSpecifier: 'element-plus',
    })
  } else if (uiLibrary === 'vant') {
    addImport(requestPath, {
      namedImports: ['showToast'],
      moduleSpecifier: 'vant',
    })
  }

  // 2. 处理 router 导入
  if (hasRouter) {
    addImport(requestPath, {
      defaultImport: 'router',
      moduleSpecifier: '@/router',
    })
  }

  // 3. 处理 getToken 导入
  if (hasToken) {
    addImport(requestPath, {
      namedImports: ['getToken'],
      moduleSpecifier: '@/utils/authToken',
    })
  }

  // 4. 更新 createRequest 调用中的 onError 和 tokenGetter
  const project = new Project()
  const sourceFile = project.addSourceFileAtPath(requestPath)

  const callExpressions = sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)
  const createRequestCall = callExpressions.find((callExpr) => {
    const expression = callExpr.getExpression()
    return expression.getText() === 'createRequest'
  })

  if (createRequestCall) {
    const args = createRequestCall.getArguments()
    if (args.length > 0 && args[0].getKind() === SyntaxKind.ObjectLiteralExpression) {
      const configObj = args[0]

      // 更新 onError
      let onErrorProperty = configObj.getProperty('onError')
      const onErrorBody = generateOnErrorBody(uiLibrary, hasRouter)

      if (!onErrorProperty && onErrorBody) {
        configObj.addPropertyAssignment({
          name: 'onError',
          initializer: `(error) => ${onErrorBody}`,
        })
      } else if (onErrorProperty && onErrorBody) {
        if (onErrorProperty.getKind() === SyntaxKind.PropertyAssignment) {
          const onErrorInitializer = onErrorProperty.getInitializer()
          if (onErrorInitializer) {
            const onErrorText = onErrorInitializer.getText()
            if (
              onErrorText.includes('//') ||
              onErrorText.trim() === '() {}' ||
              onErrorText.trim() === '() => {}'
            ) {
              onErrorInitializer.replaceWithText(`(error) => ${onErrorBody}`)
            } else if (uiLibrary && onErrorNotificationSnippets[uiLibrary]) {
              const hasNotification =
                onErrorText.includes('notification.error') ||
                onErrorText.includes('ElNotification.error') ||
                onErrorText.includes('showToast')

              if (!hasNotification) {
                onErrorInitializer.replaceWithText(`(error) => ${onErrorBody}`)
              }
            }
          }
        }
      }

      // 更新 configRewrite
      if (hasToken) {
        let configRewriteProperty = configObj.getProperty('configRewrite')
        if (!configRewriteProperty) {
          configObj.addPropertyAssignment({
            name: 'configRewrite',
            initializer: generateConfigRewriteSnippet(),
          })
        } else if (configRewriteProperty.getKind() === SyntaxKind.PropertyAssignment) {
          const configRewriteInitializer = configRewriteProperty.getInitializer()
          if (configRewriteInitializer) {
            const configRewriteText = configRewriteInitializer.getText()
            if (configRewriteText.includes('//')) {
              configRewriteInitializer.replaceWithText(generateConfigRewriteSnippet())
            }
          }
        }
      }
    }
  }

  sourceFile.saveSync()
}

/**
 * Axios 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) {
    const requestDir = path.join(targetDir, 'src/utils/request')
    if (fs.existsSync(requestDir)) {
      fs.removeSync(requestDir)
    }
    const apiDir = path.join(targetDir, 'src/api')
    if (fs.existsSync(apiDir)) {
      fs.removeSync(apiDir)
    }

    const utilsIndexPath = path.join(targetDir, 'src/utils/index.ts')
    if (fs.existsSync(utilsIndexPath)) {
      const project = new Project()
      const sourceFile = project.addSourceFileAtPath(utilsIndexPath)
      const exportDeclarations = sourceFile.getExportDeclarations()

      for (const exp of exportDeclarations) {
        const moduleSpecifier = exp.getModuleSpecifier()
        if (moduleSpecifier?.getText().replace(/['"]/g, '') === './request') {
          exp.remove()
        }
      }

      const remainingExports = sourceFile.getExportDeclarations()
      if (remainingExports.length === 0) {
        const statements = sourceFile.getStatements()
        if (statements.length === 0) {
          fs.removeSync(utilsIndexPath)
        } else {
          sourceFile.saveSync()
        }
      } else {
        sourceFile.saveSync()
      }
    }

    return
  }

  // 1. 复制模板文件到目标项目
  const templateDir = getTemplateDir()
  const requestTemplateDir = path.join(templateDir, 'request')
  const utilsTargetDir = path.join(targetDir, 'src/utils')
  fs.ensureDirSync(utilsTargetDir)
  fs.copySync(requestTemplateDir, path.join(utilsTargetDir, 'request'))

  // 2. 添加 axios 依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['axios'] = `^${await getPackageVersion('axios', '1.13.2')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 3. 检测并集成依赖
  updateRequestFile(targetDir)
}

/**
 * 运行 axios 功能的所有集成点
 * @param {string} targetDir - 目标项目目录
 */
export async function runIntegrations(targetDir) {
  const requestPath = path.join(targetDir, 'src/utils/request/index.ts')
  if (fs.existsSync(requestPath)) {
    updateRequestFile(targetDir)
  }
}

export default featureHandler
