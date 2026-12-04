import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { Project, SyntaxKind } from 'ts-morph'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { hasFeatureMarker } from '../../../utils/templateMarkers.js'
import { addArrayElement, addImport } from '../../../utils/tsMorphHelpers.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * UI 库信息
 */
export const libraryInfo = {
  name: 'Vant',
  description: '轻量、可定制的移动端 Vue 组件库',
}

/**
 * 获取组件模板目录
 * @param {string} componentName - 组件名称
 * @returns {string} 模板目录路径
 */
export function getComponentTemplateDir(componentName) {
  return path.join(__dirname, 'components', componentName)
}

/**
 * 检查是否支持某个组件
 * @param {string} componentName - 组件名称
 * @returns {boolean}
 */
export function hasComponent(componentName) {
  return fs.existsSync(getComponentTemplateDir(componentName))
}

/**
 * 复制组件到目标项目
 * @param {string} componentName - 组件名称
 * @param {string} targetDir - 目标项目目录
 * @param {string} [targetPath] - 目标路径（默认 src/components/{componentName}）
 */
export function copyComponent(componentName, targetDir, targetPath) {
  const templateDir = getComponentTemplateDir(componentName)
  if (!fs.existsSync(templateDir)) {
    return false
  }

  const destDir = targetPath || path.join(targetDir, 'src/components', componentName)
  fs.ensureDirSync(destDir)
  fs.copySync(templateDir, destDir)
  return true
}

/**
 * Vant 安装处理器
 * @param {boolean} selected - 是否选择
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) return

  // 1. 添加依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  const hasTailwind = !!(
    (packageJson.dependencies && packageJson.dependencies['tailwindcss']) ||
    (packageJson.devDependencies && packageJson.devDependencies['tailwindcss'])
  )
  packageJson.dependencies['vant'] = `^${await getPackageVersion('vant', '4.10.2')}`
  packageJson.devDependencies['@vant/auto-import-resolver'] =
    `^${await getPackageVersion('@vant/auto-import-resolver', '1.3.0')}`
  packageJson.devDependencies['postcss-px-to-viewport-8-plugin'] =
    `^${await getPackageVersion('postcss-px-to-viewport-8-plugin', '1.2.5')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 2. 配置 unplugin-auto-import 和 unplugin-vue-components 自动导入
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  if (!hasFeatureMarker(viteConfigPath)) {
    addImport(viteConfigPath, {
      namedImports: ['VantResolver'],
      moduleSpecifier: '@vant/auto-import-resolver',
    })

    // Vant 需要同时配置 AutoImport 和 Components 的 resolvers
    addArrayElement(viteConfigPath, {
      arrayPath: 'AutoImport.resolvers',
      element: hasTailwind ? 'VantResolver({ importStyle: false })' : 'VantResolver()',
      position: 'end',
      checkDuplicate: (text) => text.includes('VantResolver'),
    })
    addArrayElement(viteConfigPath, {
      arrayPath: 'Components.resolvers',
      element: hasTailwind ? 'VantResolver({ importStyle: false })' : 'VantResolver()',
      position: 'end',
      checkDuplicate: (text) => text.includes('VantResolver'),
    })
  }

  // 3. 修改 html 模板
  const indexHtmlPath = path.join(targetDir, 'index.html')
  let indexHtml = fs.readFileSync(indexHtmlPath, 'utf-8')
  // 不设置 maximum/minimum-scale：禁止缩放违反 WCAG 1.4.4 可访问性要求，
  // viewport-fit=cover 保留以适配刘海屏
  const viewportMetaContent = 'width=device-width, initial-scale=1.0, viewport-fit=cover'
  const viewportMetaRegex = /<meta\s+name=["']viewport["'][^>]*>/i
  if (viewportMetaRegex.test(indexHtml)) {
    indexHtml = indexHtml.replace(
      viewportMetaRegex,
      `<meta name="viewport" content="${viewportMetaContent}">`,
    )
  } else {
    indexHtml = indexHtml.replace(
      '<head>',
      `<head><meta name="viewport" content="${viewportMetaContent}">`,
    )
  }
  // body 标签可能带有既有属性，用正则兼容（仅当尚未设置 ontouchstart 时追加）
  if (!/ontouchstart/.test(indexHtml)) {
    indexHtml = indexHtml.replace(/<body(\s[^>]*)?>/i, (match, attrs = '') => {
      return `<body${attrs} ontouchstart="">`
    })
  }
  fs.writeFileSync(indexHtmlPath, indexHtml)

  // 4. 配置 vant.css 并修改 main.css 中 body 的 min-height 或 height 为 dvh
  const mainCssPath = path.join(targetDir, 'src/assets/styles/main.css')
  const vantCssSrcPath = path.join(__dirname, 'vant.css')
  const vantCssDestPath = path.join(targetDir, 'src/assets/styles/vant.css')

  if (fs.existsSync(vantCssSrcPath)) {
    let vantCssContent = fs.readFileSync(vantCssSrcPath, 'utf-8')
    if (hasTailwind) {
      // 使用 tailwindcss 时需要设置根字体大小以适配 rem 单位
      const rootFontSizeCss = [
        '',
        'html {',
        '  /* 100vw / 375 * 16 = 4.2667vw; 设置rootFontSize适配tailwindcss的rem */',
        '  font-size: 4.2667vw;',
        '}',
        '',
      ].join('\n')
      // 插入到 :root:root 块之后
      vantCssContent = vantCssContent.replace(/(:root:root\s*\{[^}]*\}\s*)/, `$1${rootFontSizeCss}`)
    } else {
      // 移除原有的 layer 注解 import，退回普通的 Vant css 按需引入
      vantCssContent = vantCssContent.replace(
        /@import\s+['"]vant\/lib\/index\.css['"]\s+layer\(components\);\s*/,
        '',
      )
    }
    fs.outputFileSync(vantCssDestPath, vantCssContent)
  }

  if (fs.existsSync(mainCssPath)) {
    let mainCss = fs.readFileSync(mainCssPath, 'utf-8')
    // 直接替换 min-height 和 height 中的 vh 为 dvh
    mainCss = mainCss.replace(/(min-height|height)\s*:\s*(\d+)vh/gi, '$1: $2dvh')

    // 引入 vant.css
    if (!mainCss.includes("@import './vant.css';")) {
      mainCss = `@import './vant.css';\n${mainCss}`
    }

    fs.writeFileSync(mainCssPath, mainCss)
  }

  // 5. 配置 vite.config.js 使用 postcss-px-to-viewport-8-plugin 插件
  // 新模板已内置 ui=vant 条件块，由标记处理器生成
  if (!hasFeatureMarker(viteConfigPath)) {
    addImport(viteConfigPath, {
      defaultImport: 'pxToViewport',
      moduleSpecifier: 'postcss-px-to-viewport-8-plugin',
    })

    // 配置 css.postcss.plugins
    const project = new Project()
    const sourceFile = project.addSourceFileAtPath(viteConfigPath)
    const defineConfigCall = sourceFile
      .getDescendantsOfKind(SyntaxKind.CallExpression)
      .find((callExpr) => callExpr.getExpression().getText() === 'defineConfig')

    if (!defineConfigCall) return

    const firstArg = defineConfigCall.getArguments()[0]
    let configObj = null

    // 检查是否是箭头函数（新的函数式 defineConfig）
    if (firstArg && firstArg.getKind() === SyntaxKind.ArrowFunction) {
      // 查找 return 语句中的对象字面量
      const returnStatement = firstArg
        .getDescendantsOfKind(SyntaxKind.ReturnStatement)
        .find((stmt) => {
          const returnExpr = stmt.getExpression()
          return returnExpr && returnExpr.getKind() === SyntaxKind.ObjectLiteralExpression
        })
      if (returnStatement) {
        const returnExpr = returnStatement.getExpression()
        if (returnExpr && returnExpr.getKind() === SyntaxKind.ObjectLiteralExpression) {
          configObj = returnExpr
        }
      }
    } else if (firstArg && firstArg.getKind() === SyntaxKind.ObjectLiteralExpression) {
      // 兼容旧的对象字面量形式
      configObj = firstArg
    }

    if (!configObj) return

    // 获取或创建 css 对象
    const getOrCreateObject = (parent, name) => {
      let property = parent.getProperty(name)
      if (!property) {
        property = parent.addPropertyAssignment({ name, initializer: '{}' })
      }
      let obj = property.getInitializer()
      if (!obj || obj.getKind() !== SyntaxKind.ObjectLiteralExpression) {
        property.setInitializer('{}')
        obj = property.getInitializer()
      }
      return obj
    }

    // 获取或创建 plugins 数组
    const getOrCreateArray = (parent, name) => {
      let property = parent.getProperty(name)
      if (!property) {
        property = parent.addPropertyAssignment({ name, initializer: '[]' })
      }
      let arr = property.getInitializer()
      if (!arr || arr.getKind() !== SyntaxKind.ArrayLiteralExpression) {
        property.setInitializer('[]')
        arr = property.getInitializer()
      }
      return arr
    }

    const cssObj = getOrCreateObject(configObj, 'css')
    const postcssObj = getOrCreateObject(cssObj, 'postcss')
    const pluginsArray = getOrCreateArray(postcssObj, 'plugins')

    // 添加 pxToViewport 插件（如果不存在）
    const exists = pluginsArray.getElements().some((el) => el.getText().includes('pxToViewport'))
    if (!exists) {
      pluginsArray.addElement('pxToViewport({ mediaQuery: true, viewportWidth: 375 })')
    }

    sourceFile.saveSync()
  }

  // 6. 检测并集成 axios（兼容目录与单文件形式）
  const requestIndexPath = path.join(targetDir, 'src/utils/request/index.ts')
  const requestFilePath = path.join(targetDir, 'src/utils/request.ts')
  if (fs.existsSync(requestIndexPath) || fs.existsSync(requestFilePath)) {
    try {
      const axiosModule = await import('../../create-features/axios/index.js')
      if (axiosModule.runIntegrations) {
        await axiosModule.runIntegrations(targetDir)
      }
    } catch (_error) {
      // 如果导入失败，忽略错误（axios 可能未安装）
    }
  }
}

export default featureHandler
