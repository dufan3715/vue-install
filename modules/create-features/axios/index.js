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
import { authTokenExports } from '../../../utils/authTokenHelpers.js'
import { uninstallSkillDoc } from '../../../utils/agentDocs.js'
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
  if (deps['antdv-next']) return 'antdv-next'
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
 * 检测是否存在 getToken 导出（支持 ts/tsx/js 多后缀，且校验真实导出语句）
 * @param {string} targetDir - 目标项目目录
 * @returns {boolean}
 */
function hasGetToken(targetDir) {
  return authTokenExports(targetDir, ['getToken'])
}

/**
 * UI 库特定的错误提示代码片段
 */
const onErrorNotificationSnippets = {
  'ant-design-vue': `notification.error({
      description: message,
      message: 'Error',
    })`,
  // antdv-next 的 notification ArgsProps 用 title 字段（antd v4 是 message）
  'antdv-next': `notification.error({
      description: message,
      title: 'Error',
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
  // redirect 保存原始地址，router 序列化 query 时自动编码，登录页直接读取跳转
  return `router.replace({
        path: '/login',
        query: { redirect: window.location.href },
      })`
}

/**
 * 生成完整的 onError 函数体
 * @param {string} uiLibrary - UI 库名称
 * @param {boolean} hasRouter - 是否安装了 router
 * @returns {string} onError 函数体代码
 */
function generateOnErrorBody(uiLibrary, hasRouter) {
  const hasNotification = Boolean(onErrorNotificationSnippets[uiLibrary])
  const notificationSnippet = onErrorNotificationSnippets[uiLibrary] || ''

  const handler401 = get401HandlerSnippet(hasRouter)

  // message 变量仅在需要 UI 提示时按需声明；无 UI 库时不输出 console.error（错误直接 reject 到调用方）
  return `{
    // AxiosError 无顶层 status 属性，需从 response 上取 HTTP 状态码
    const status = error.status ?? error.response?.status
    ${hasNotification ? `const message = error.response?.data?.message || error.message || '网络请求异常'` : ''}
    if (status === 401 || error.response?.data?.code === 401) {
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
      // headers 兼容 AxiosHeaders 实例与普通对象，大小写形态均做存在性判断
      const hasAuth =
        Boolean(config.headers['Authorization']) ||
        Boolean(config.headers['authorization']) ||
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
 * 解析目标项目的 request 封装文件路径（兼容目录与单文件两种形态）
 * @param {string} targetDir - 目标项目目录
 * @returns {string|null} request 文件路径，不存在时返回 null
 */
function resolveRequestPath(targetDir) {
  const dirIndexPath = path.join(targetDir, 'src/utils/request/index.ts')
  if (fs.existsSync(dirIndexPath)) return dirIndexPath
  const singleFilePath = path.join(targetDir, 'src/utils/request.ts')
  if (fs.existsSync(singleFilePath)) return singleFilePath
  return null
}

/**
 * 更新 request 文件，集成检测到的依赖
 * 仅处理带 `vue-install:managed` 标记的文件，未标记的文件保持原样
 * @param {string} targetDir - 目标项目目录
 */
function updateRequestFile(targetDir) {
  const requestPath = resolveRequestPath(targetDir)
  if (!requestPath) return

  // managed 标记校验：非脚手架托管的文件不做 AST 改写
  const content = fs.readFileSync(requestPath, 'utf-8')
  if (!content.includes('vue-install:managed')) return

  const uiLibrary = detectUILibrary(targetDir)
  const hasRouter = hasVueRouter(targetDir)
  const hasToken = hasGetToken(targetDir)

  // 1. 处理 UI 库的 notification/toast 导入
  if (uiLibrary === 'ant-design-vue' || uiLibrary === 'antdv-next') {
    addImport(requestPath, {
      namedImports: ['notification'],
      moduleSpecifier: uiLibrary,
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
    uninstallSkillDoc(targetDir, 'axios')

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
  // 覆盖安装时清理旧版随模板分发的 README（文档现统一收敛到 .agents/skills/）
  fs.removeSync(path.join(utilsTargetDir, 'request', 'README.md'))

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
  const requestPath = resolveRequestPath(targetDir)
  if (requestPath) {
    updateRequestFile(targetDir)
  }
}

export default featureHandler
