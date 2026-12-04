/**
 * @file 国际化 (vue-i18n) 特性安装器
 * @description
 * 负责复制 i18n 模板、安装依赖、配置 vite.config.ts 自动导入、
 * 在 main.ts 挂载插件，以及与 Layout 和 Header 进行 LocaleSwitcher 组件的自动集成。
 */

import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { getPackageVersion } from '../../../utils/packageHelpers.js'
import { uninstallSkillDoc } from '../../../utils/agentDocs.js'
import { rewriteAntdvImportsForAntdvNext } from '../../../utils/antdvNextAdapter.js'
import { hasFeatureMarker } from '../../../utils/templateMarkers.js'
import {
  addArrayElement,
  addImport,
  addStatementBefore,
  hasSlot,
  modifyVueScriptAST,
  replaceSlot,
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
 * 获取 LocaleSwitcher 组件模板目录
 * antdv-next 的组件 API 与 antd v4 兼容，复用 ant-design-vue 的模板
 * @param {string} uiLibrary - UI 库名称
 * @returns {string} 模板目录路径
 */
function getLocaleSwitcherTemplateDir(uiLibrary) {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  const uiDir = path.join(currentDir, '../../create-ui')
  const libDir = uiLibrary === 'antdv-next' ? 'ant-design-vue' : uiLibrary
  return path.join(uiDir, libDir, 'components', 'locale-switcher')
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
  // antdv-next API 兼容 antd v4，可复用 antdv 的 locale-switcher 组件模板
  if (deps['antdv-next']) return 'antdv-next'
  if (deps['@antdv-next/mobile']) return 'antdv-next-mobile'
  if (deps['element-plus']) return 'element-plus'
  if (deps['vant']) return 'vant'
  return null
}

/**
 * i18n 功能的集成点配置
 */
/**
 * Layout 中的 antd locale 注入代码（替换模板占位符）
 */
const antdLocaleSnippet = `const { locale } = useI18n()

const antdLocaleMap: Record<string, typeof zhCN> = {
  'zh-CN': zhCN,
  'zh-TW': zhTW,
  'en-US': enUS,
}
const antdLocale = ref(zhCN)

const dayjsLocaleMap: Record<string, string> = {
  'zh-CN': 'zh-cn',
  'zh-TW': 'zh-tw',
  'en-US': 'en',
}
watchEffect(() => {
  antdLocale.value = antdLocaleMap[locale.value] ?? zhCN
  dayjs.locale(dayjsLocaleMap[locale.value] ?? 'zh-cn')
})`

/**
 * 将语言同步到 antdv-next-mobile 的 am-config-provider
 * @param {string} layoutPath - 移动端 Layout 路径
 */
async function applyMobileLocaleIntegration(layoutPath) {
  let content = fs.readFileSync(layoutPath, 'utf-8')
  if (content.includes('mobileLocale') || content.includes(':locale=')) return

  modifyVueScriptAST(layoutPath, (sourceFile) => {
    const hasModule = (moduleSpecifier) =>
      sourceFile.getImportDeclarations().some((imp) => {
        return imp.getModuleSpecifierValue() === moduleSpecifier
      })

    if (!hasModule('vue-i18n')) {
      sourceFile.addImportDeclaration({ namedImports: ['useI18n'], moduleSpecifier: 'vue-i18n' })
    }
    if (!hasModule('@antdv-next/mobile/locale/zh_CN')) {
      sourceFile.addImportDeclaration({
        defaultImport: 'zhCN',
        moduleSpecifier: '@antdv-next/mobile/locale/zh_CN',
      })
    }
    if (!hasModule('@antdv-next/mobile/locale/en_US')) {
      sourceFile.addImportDeclaration({
        defaultImport: 'enUS',
        moduleSpecifier: '@antdv-next/mobile/locale/en_US',
      })
    }

    const vueImport = sourceFile
      .getImportDeclarations()
      .find((imp) => imp.getModuleSpecifierValue() === 'vue')
    if (vueImport) {
      if (!vueImport.getNamedImports().some((named) => named.getName() === 'computed')) {
        vueImport.addNamedImport('computed')
      }
    } else {
      sourceFile.addImportDeclaration({ namedImports: ['computed'], moduleSpecifier: 'vue' })
    }
  })

  content = fs.readFileSync(layoutPath, 'utf-8')
  // ts-morph 追加 import 时会补分号，统一去掉以保持项目风格
  content = content.replace(/^(\s*import\s[^\n]*?);$/gm, '$1')
  content = content.replace(
    '</script>',
    `\nconst { locale } = useI18n()\nconst mobileLocale = computed(() => (locale.value === 'en-US' ? enUS : zhCN))\n</script>`,
  )
  content = content.replace(
    /<am-config-provider\b([^>]*)>/,
    '<am-config-provider$1 :locale="mobileLocale">',
  )
  fs.writeFileSync(layoutPath, content)
}

/**
 * 将 antd 组件内置文案与 dayjs 日期本地化接入应用语言
 * a-config-provider 位于 App.vue，因此语言与 dayjs 同步也落在 App.vue
 * @param {string} targetDir - 目标项目目录
 */
async function applyAntdLocaleIntegration(targetDir) {
  const appVuePath = path.join(targetDir, 'src/App.vue')
  if (!fs.existsSync(appVuePath)) return

  const mobileLayoutPath = path.join(targetDir, 'src/components/Layout/index.vue')
  if (fs.existsSync(mobileLayoutPath)) {
    const mobileLayout = fs.readFileSync(mobileLayoutPath, 'utf-8')
    if (mobileLayout.includes('<am-config-provider')) {
      await applyMobileLocaleIntegration(mobileLayoutPath)
      return
    }
  }

  const content = fs.readFileSync(appVuePath, 'utf-8')
  // 新模板已内置 antdLocale 条件块，由标记处理器按 UI/功能求值
  if (hasFeatureMarker(appVuePath)) return
  // 独立安装时按实际 UI 库选择 locale 包路径，避免 antdv-next 项目解析 ant-design-vue
  const uiLibrary = detectUILibrary(targetDir)
  const localePackage =
    uiLibrary === 'antdv-next' ? 'antdv-next/dist/locale' : 'ant-design-vue/es/locale'
  // 兼容带/不带脚手架标记的占位声明；独立安装时标记可能已被布局安装器清理
  const localeDeclarationPattern =
    /(?:\/\/ i18n:antd-locale\r?\n)?const antdLocale = (?:ref\(zhCN\)|zhCN)/
  if (!localeDeclarationPattern.test(content)) return
  // 已集成（ref 仍会匹配占位声明，需用完整片段判断）时直接返回，保证幂等
  if (content.includes('const antdLocaleMap') && content.includes('watchEffect(')) return

  // 1. 注入 import：useI18n / dayjs 语言包；ref、watchEffect 合并进已有的 vue import
  modifyVueScriptAST(appVuePath, (sourceFile) => {
    const hasModule = (moduleSpecifier) =>
      sourceFile.getImportDeclarations().some((imp) => {
        return imp.getModuleSpecifierValue() === moduleSpecifier
      })

    if (!hasModule('vue-i18n')) {
      sourceFile.addImportDeclaration({ namedImports: ['useI18n'], moduleSpecifier: 'vue-i18n' })
    }
    if (!hasModule(`${localePackage}/en_US`)) {
      sourceFile.addImportDeclaration({
        defaultImport: 'enUS',
        moduleSpecifier: `${localePackage}/en_US`,
      })
    }
    if (!hasModule(`${localePackage}/zh_TW`)) {
      sourceFile.addImportDeclaration({
        defaultImport: 'zhTW',
        moduleSpecifier: `${localePackage}/zh_TW`,
      })
    }
    if (!hasModule('dayjs')) {
      sourceFile.addImportDeclaration({ defaultImport: 'dayjs', moduleSpecifier: 'dayjs' })
    }
    if (!hasModule('dayjs/locale/zh-cn')) {
      sourceFile.addImportDeclaration({ moduleSpecifier: 'dayjs/locale/zh-cn' })
    }
    if (!hasModule('dayjs/locale/zh-tw')) {
      sourceFile.addImportDeclaration({ moduleSpecifier: 'dayjs/locale/zh-tw' })
    }

    const vueImport = sourceFile
      .getImportDeclarations()
      .find((imp) => imp.getModuleSpecifierValue() === 'vue')
    if (vueImport) {
      for (const name of ['ref', 'watchEffect']) {
        if (!vueImport.getNamedImports().some((namedImport) => namedImport.getName() === name)) {
          vueImport.addNamedImport(name)
        }
      }
    } else {
      sourceFile.addImportDeclaration({
        namedImports: ['ref', 'watchEffect'],
        moduleSpecifier: 'vue',
      })
    }
  })

  // 2. 替换占位符（antdLocale 使用 ref，watchEffect 同步语言与 dayjs）
  const updated = fs
    .readFileSync(appVuePath, 'utf-8')
    .replace(localeDeclarationPattern, antdLocaleSnippet)
  fs.writeFileSync(appVuePath, updated)

  // 3. dayjs 作为直接依赖（antd 内部也使用 dayjs）
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  if (!packageJson.dependencies) {
    packageJson.dependencies = {}
  }
  if (!packageJson.dependencies.dayjs) {
    packageJson.dependencies.dayjs = `^${await getPackageVersion('dayjs', '1.11.23')}`
    fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
  }
}

const integrationPoints = {
  /**
   * Layout 组件集成
   */
  layout: {
    detect: (targetDir) => fs.existsSync(path.join(targetDir, 'src/components/Layout/Header.vue')),

    integrate: async (targetDir) => {
      const uiLibrary = detectUILibrary(targetDir)

      // Header.vue 注入 LocaleSwitcher
      const headerPath = path.join(targetDir, 'src/components/Layout/Header.vue')
      const hasHeader = fs.existsSync(headerPath)
      const headerHasMarkers = hasHeader && hasFeatureMarker(headerPath)
      // 必须在 replaceSlot 之前计算，否则旧模板的 slot 已被替换，导致组件不复制
      const needsLocaleSwitcher =
        hasHeader && (hasSlot(headerPath, 'i18n', 'LocaleSwitcher') || headerHasMarkers)

      // 旧模板使用自闭合 slot 占位；带功能标记的新模板由标记处理器负责注入
      if (hasHeader && !headerHasMarkers && hasSlot(headerPath, 'i18n', 'LocaleSwitcher')) {
        modifyVueScriptAST(headerPath, (sourceFile) => {
          const hasImport = sourceFile.getImportDeclarations().some((imp) => {
            return imp.getModuleSpecifierValue() === '@/components/LocaleSwitcher/index.vue'
          })

          if (!hasImport) {
            sourceFile.addImportDeclaration({
              defaultImport: 'LocaleSwitcher',
              moduleSpecifier: '@/components/LocaleSwitcher/index.vue',
            })
          }
        })

        // 替换占位符
        replaceSlot(headerPath, 'i18n', 'LocaleSwitcher', '<LocaleSwitcher />')
      }

      // 复制 LocaleSwitcher 组件（新模板由标记块引用，不能依赖旧 slot 注入路径）
      if (needsLocaleSwitcher && uiLibrary) {
        const localeSwitcherTemplateDir = getLocaleSwitcherTemplateDir(uiLibrary)
        const localeSwitcherTargetDir = path.join(targetDir, 'src/components/LocaleSwitcher')

        if (fs.existsSync(localeSwitcherTemplateDir)) {
          fs.ensureDirSync(localeSwitcherTargetDir)
          // 仅复制 .vue 模板，排除组件自身的 index.js 等 CLI 内部文件
          const switcherFiles = fs.readdirSync(localeSwitcherTemplateDir)
          for (const file of switcherFiles.filter((f) => f.endsWith('.vue'))) {
            fs.copySync(
              path.join(localeSwitcherTemplateDir, file),
              path.join(localeSwitcherTargetDir, file),
            )
          }

          // antdv-next 项目安装的是 @antdv-next/icons，需改写组件内的图标 import
          if (uiLibrary === 'antdv-next') {
            rewriteAntdvImportsForAntdvNext(localeSwitcherTargetDir)
          }
        }
      }

      // antd 组件内置文案 / dayjs 日期本地化跟随应用语言
      await applyAntdLocaleIntegration(targetDir)
    },
  },
}

/**
 * Vue I18n 功能处理器
 * @param {boolean} selected - 是否选择启用此功能
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(selected, targetDir) {
  if (!selected) {
    fs.removeSync(path.join(targetDir, 'src/i18n'))
    uninstallSkillDoc(targetDir, 'vue-i18n')
    return
  }

  // 1. 复制模板文件到目标项目
  const templateDir = getTemplateDir()
  const i18nTargetDir = path.join(targetDir, 'src/i18n')
  fs.copySync(templateDir, i18nTargetDir)
  // 覆盖安装时清理旧版随模板分发的 README（文档现统一收敛到源码 JSDoc 与 .agents/skills/）
  fs.removeSync(path.join(i18nTargetDir, 'README.md'))

  // 2. 添加 vue-i18n 依赖
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.dependencies['vue-i18n'] = `^${await getPackageVersion('vue-i18n', '11.4.23')}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  // 3. 修改 vite.config.ts - 添加 AutoImport
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  if (fs.existsSync(viteConfigPath) && !hasFeatureMarker(viteConfigPath)) {
    addArrayElement(viteConfigPath, {
      arrayPath: 'AutoImport.imports',
      element: "'vue-i18n'",
      position: 'end',
      checkDuplicate: (text) => text.includes("'vue-i18n'"),
    })
  }

  // 4. 修改 main.ts - 添加 i18n 插件
  const mainTsPath = path.join(targetDir, 'src/main.ts')
  const mainSource = fs.existsSync(mainTsPath) ? fs.readFileSync(mainTsPath, 'utf-8') : ''
  const hasI18nIntegration =
    /from ['"](?:@\/|\.\/)i18n['"]/.test(mainSource) && mainSource.includes('app.use(i18n)')
  if (fs.existsSync(mainTsPath) && !hasFeatureMarker(mainTsPath) && !hasI18nIntegration) {
    addImport(mainTsPath, {
      defaultImport: 'i18n',
      moduleSpecifier: '@/i18n',
    })
    addStatementBefore(mainTsPath, {
      targetPattern: 'app.mount(',
      newStatement: 'app.use(i18n)',
      targetType: 'call',
    })
  }

  // 5. 添加 VSCode i18n-ally 扩展推荐
  const vscodeExtensionsPath = path.join(targetDir, '.vscode/extensions.json')
  if (fs.existsSync(vscodeExtensionsPath)) {
    const vscodeExtensions = fs.readJsonSync(vscodeExtensionsPath)
    vscodeExtensions.recommendations = vscodeExtensions.recommendations || []
    if (!vscodeExtensions.recommendations.includes('lokalise.i18n-ally')) {
      vscodeExtensions.recommendations.push('lokalise.i18n-ally')
      fs.writeJsonSync(vscodeExtensionsPath, vscodeExtensions, { spaces: 2 })
    }
  }

  // 6. 检测并集成依赖 i18n 的模块
  await runIntegrations(targetDir)
}

/**
 * 运行 i18n 功能的所有集成点
 * @param {string} targetDir - 目标项目目录
 */
export async function runIntegrations(targetDir) {
  for (const [, point] of Object.entries(integrationPoints)) {
    if (point.detect(targetDir)) {
      await point.integrate(targetDir)
    }
  }
}

export default featureHandler
