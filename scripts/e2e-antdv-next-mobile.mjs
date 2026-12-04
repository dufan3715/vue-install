/**
 * @file Antdv Next Mobile UI 库集成验收脚本
 * @description
 * 验证 create-ui/antdv-next-mobile 的依赖注入、resolver 配置、移动端视口、
 * tsconfig 全局组件类型、Axios/Theme/i18n 联动、Layout 组件安装与幂等性。
 * 用法：node scripts/e2e-antdv-next-mobile.mjs
 */

import { execSync } from 'child_process'
import fs from 'fs-extra'
import path from 'path'

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const outRoot = path.join(repoRoot, '.e2e-out')
const templateDir = path.join(repoRoot, 'modules/create-app/template')

const { featureHandler: linterHandler } = await import('../modules/create-features/linter/index.js')
const { featureHandler: axiosHandler } = await import('../modules/create-features/axios/index.js')
const { featureHandler: vueRouterHandler } =
  await import('../modules/create-features/vue-router/index.js')
const { featureHandler: i18nHandler } = await import('../modules/create-features/vue-i18n/index.js')
const { featureHandler: themeHandler } = await import('../modules/create-features/theme/index.js')
const { featureHandler: mobileHandler } =
  await import('../modules/create-ui/antdv-next-mobile/index.js')
const { createFeatureContext, renderFeatureMarkers } = await import('../utils/templateMarkers.js')
const { getComponentHandler, loadUIComponents, loadUILibraries } =
  await import('../modules/create-ui/index.js')

let pass = 0
let fail = 0

/**
 * 断言并累计统计
 * @param {string} name - 用例名称
 * @param {boolean} cond - 断言结果
 * @param {string} [detail] - 失败时附加信息
 */
function check(name, cond, detail = '') {
  if (cond) {
    pass++
    console.log(`✔ ${name}`)
  } else {
    fail++
    console.log(`✘ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

/**
 * 读取文件内容（不存在时返回空串）
 * @param {string} filePath - 文件路径
 * @returns {string} 文件内容
 */
function read(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf-8') : ''
}

/** 复制 create-app 模板生成待测项目 */
function createCaseDir(name) {
  const dir = path.join(outRoot, name)
  fs.removeSync(dir)
  fs.copySync(templateDir, dir)
  const gitignore = path.join(dir, 'gitignore')
  if (fs.existsSync(gitignore)) {
    fs.renameSync(gitignore, path.join(dir, '.gitignore'))
  }
  return dir
}

// ─────────── 1. 自动发现与组件登记 ───────────
console.log('\n--- 1. UI 库自动发现 ---')
const libraries = await loadUILibraries()
const mobileLib = libraries.find((lib) => lib.value === 'antdv-next-mobile')
check('UI 库被 create-ui 自动扫描到', Boolean(mobileLib))
check(
  'UI 库名称与描述完整',
  Boolean(mobileLib?.name && mobileLib?.description),
  JSON.stringify(mobileLib),
)
check(
  'UI 库排序优先 antdv-next / antdv-next-mobile',
  libraries[0]?.value === 'antdv-next' && libraries[1]?.value === 'antdv-next-mobile',
  libraries.map((lib) => lib.value).join(', '),
)

const nextComponents = await loadUIComponents('antdv-next')
check(
  'antdv-next 组件清单复用 antd 模板',
  ['layout', 'breadcrumb', 'theme-switcher', 'locale-switcher'].every((name) =>
    nextComponents.some((comp) => comp.value === name),
  ),
  nextComponents.map((comp) => comp.value).join(', '),
)
const nextLayoutHandler = await getComponentHandler('antdv-next', 'layout')
check('antdv-next Layout 处理器可加载', typeof nextLayoutHandler === 'function')

const nextComponentDir = createCaseDir('next-components')
if (nextLayoutHandler) {
  await nextLayoutHandler(nextComponentDir)
}
const nextAppVue = read(path.join(nextComponentDir, 'src/App.vue'))
const nextLayoutVue = read(path.join(nextComponentDir, 'src/components/Layout/index.vue'))
check(
  'antdv-next 独立安装组件改写包引用',
  nextAppVue.includes("from 'antdv-next'") &&
    nextAppVue.includes("from 'antdv-next/dist/locale/zh_CN'") &&
    nextLayoutVue.includes("from 'antdv-next'"),
)

const mobileComponents = await loadUIComponents('antdv-next-mobile')
check(
  '组件清单包含 layout / theme-switcher / locale-switcher',
  ['layout', 'theme-switcher', 'locale-switcher'].every((name) =>
    mobileComponents.some((comp) => comp.value === name),
  ),
  mobileComponents.map((comp) => comp.value).join(', '),
)

// ─────────── 2. 完整安装流程（对齐 create-app 顺序） ───────────
console.log('\n--- 2. 安装流程（linter → router → axios → i18n → theme → UI → Layout） ---')
const caseDir = createCaseDir('mobile-full')

await linterHandler(true, caseDir, { linter: 'oxc' })
await vueRouterHandler(true, caseDir, { linter: 'oxc' })
await axiosHandler(true, caseDir)
await i18nHandler(true, caseDir, { linter: 'oxc' })
await themeHandler(true, caseDir, { linter: 'oxc' })
renderFeatureMarkers(
  path.join(caseDir, 'src/App.vue'),
  createFeatureContext({
    features: ['vueRouter', 'axios', 'i18n', 'theme'],
    ui: 'antdv-next-mobile',
    linter: 'oxc',
  }),
)
await mobileHandler(true, caseDir)

const layoutHandler = await getComponentHandler('antdv-next-mobile', 'layout')
check('Layout 组件处理器可加载', typeof layoutHandler === 'function')
if (layoutHandler) {
  await layoutHandler(caseDir)
}

const featureContext = createFeatureContext({
  features: ['vueRouter', 'axios', 'i18n', 'theme'],
  ui: 'antdv-next-mobile',
  linter: 'oxc',
})
renderFeatureMarkers(path.join(caseDir, 'src/main.ts'), featureContext)
renderFeatureMarkers(path.join(caseDir, 'src/App.vue'), featureContext)
renderFeatureMarkers(path.join(caseDir, 'vite.config.ts'), featureContext)
renderFeatureMarkers(path.join(caseDir, 'index.html'), featureContext)
renderFeatureMarkers(path.join(caseDir, 'src/assets/styles/main.css'), featureContext)

const packageJson = fs.readJsonSync(path.join(caseDir, 'package.json'))
check(
  'package.json 写入 @antdv-next/mobile 依赖',
  Boolean(packageJson.dependencies['@antdv-next/mobile']),
  packageJson.dependencies['@antdv-next/mobile'],
)
check(
  'package.json 写入 @antdv-next/icons 依赖',
  Boolean(packageJson.dependencies['@antdv-next/icons']),
  packageJson.dependencies['@antdv-next/icons'],
)

const viteConfig = read(path.join(caseDir, 'vite.config.ts'))
check(
  'vite.config.ts 导入 AntdvNextMobileResolver',
  viteConfig.includes("import { AntdvNextMobileResolver } from '@antdv-next/mobile/resolver'"),
)
check(
  'vite.config.ts 注册 AntdvNextMobileResolver()',
  viteConfig.includes('AntdvNextMobileResolver()'),
)
check(
  'resolver 位于 Components.resolvers 数组内',
  /Components\(\{[\s\S]*?resolvers:\s*\[[^\]]*AntdvNextMobileResolver\(\)/.test(viteConfig),
  viteConfig.match(/Components\(\{[\s\S]*?\}\)/)?.[0],
)

const indexHtml = read(path.join(caseDir, 'index.html'))
check('index.html 设置 viewport-fit=cover', indexHtml.includes('viewport-fit=cover'))
check('index.html 未禁止页面缩放（WCAG 1.4.4）', !indexHtml.includes('maximum-scale'))
check('index.html body 追加 ontouchstart', /<body[^>]*ontouchstart=""/.test(indexHtml))

const tsconfigApp = fs.readJsonSync(path.join(caseDir, 'tsconfig.app.json'))
check(
  'tsconfig.app.json 注入 @antdv-next/mobile/global 类型',
  (tsconfigApp.compilerOptions?.types || []).includes('@antdv-next/mobile/global'),
  JSON.stringify(tsconfigApp.compilerOptions?.types),
)

const mainCss = read(path.join(caseDir, 'src/assets/styles/main.css'))
check('main.css 中 100vh 统一替换为 100dvh', !/\d+vh/.test(mainCss) && mainCss.includes('100dvh'))

// ─────────── 3. Layout 与切换器联动 ───────────
console.log('\n--- 3. Layout / 切换器联动 ---')
const layoutDir = path.join(caseDir, 'src/components/Layout')
check(
  'Layout 三件套已复制',
  ['index.vue', 'Header.vue', 'Footer.vue'].every((file) =>
    fs.existsSync(path.join(layoutDir, file)),
  ),
)

const appVue = read(path.join(caseDir, 'src/App.vue'))
check(
  'App.vue 导入 Layout 并包裹 router-view',
  appVue.includes("import Layout from '@/components/Layout/index.vue'") &&
    appVue.includes('<Layout>') &&
    appVue.includes('</Layout>'),
)

const layoutIndex = read(path.join(layoutDir, 'index.vue'))
check(
  'theme 集成把 currentTheme 接到 useTheme().theme',
  layoutIndex.includes('useTheme().theme'),
  layoutIndex.match(/const currentTheme[^\n]*/)?.[0],
)
check(
  'Layout 使用 am-config-provider 传 algorithm',
  layoutIndex.includes('<am-config-provider') && layoutIndex.includes('algorithm'),
)
check(
  'Layout 的 am-config-provider 同步 i18n locale',
  layoutIndex.includes(':locale="mobileLocale"') &&
    layoutIndex.includes("from '@antdv-next/mobile/locale/zh_CN'") &&
    layoutIndex.includes('useI18n'),
  layoutIndex.match(/<am-config-provider[^>]*>/)?.[0],
)

const headerVue = read(path.join(layoutDir, 'Header.vue'))
check(
  'Header 注入 ThemeSwitcher 组件',
  headerVue.includes('<ThemeSwitcher />') &&
    headerVue.includes("import ThemeSwitcher from '@/components/ThemeSwitcher/index.vue'"),
)
check(
  'Header 注入 LocaleSwitcher 组件',
  headerVue.includes('<LocaleSwitcher />') &&
    headerVue.includes("import LocaleSwitcher from '@/components/LocaleSwitcher/index.vue'"),
)
check(
  'Header 占位注释已被替换',
  !headerVue.includes('theme:ThemeSwitcher') && !headerVue.includes('i18n:LocaleSwitcher'),
)

check(
  'ThemeSwitcher 使用 am-button 模板',
  read(path.join(caseDir, 'src/components/ThemeSwitcher/index.vue')).includes('<am-button'),
)
check(
  'LocaleSwitcher 使用 am-action-sheet 模板',
  read(path.join(caseDir, 'src/components/LocaleSwitcher/index.vue')).includes('<am-action-sheet'),
)
check(
  '切换器目录未混入 CLI 处理器文件',
  !fs.existsSync(path.join(caseDir, 'src/components/ThemeSwitcher/index.js')) &&
    !fs.existsSync(path.join(caseDir, 'src/components/LocaleSwitcher/index.js')),
)

// ─────────── 4. Axios 联动 ───────────
console.log('\n--- 4. Axios 联动 ---')
const requestFile = read(path.join(caseDir, 'src/utils/request/index.ts'))
check(
  'request 从 @antdv-next/mobile 引入 notification',
  requestFile.includes("import { notification } from '@antdv-next/mobile'"),
)
check(
  'onError 使用移动端 notification.error（title + description）',
  requestFile.includes('notification.error({') && requestFile.includes("title: 'Error'"),
)
check('onError 未残留其他 UI 库提示调用', !requestFile.includes('ElNotification.error'))

// ─────────── 5. 生成代码语法校验 ───────────
console.log('\n--- 5. 生成代码语法校验（ts / sfc） ---')
const tsFiles = [
  'vite.config.ts',
  'src/main.ts',
  'src/router/index.ts',
  'src/utils/request/index.ts',
]
const { ts } = await import('ts-morph')
const tsSyntaxErrors = []
for (const file of tsFiles) {
  const filePath = path.join(caseDir, file)
  if (!fs.existsSync(filePath)) continue
  const sourceFile = ts.createSourceFile(file, fs.readFileSync(filePath, 'utf-8'), {
    languageVersion: ts.ScriptTarget.ESNext,
  })
  if (sourceFile.parseDiagnostics.length > 0) {
    tsSyntaxErrors.push(
      `${file}: ${sourceFile.parseDiagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' ')).join('; ')}`,
    )
  }
}
check('生成的 ts 文件无语法错误', tsSyntaxErrors.length === 0, tsSyntaxErrors.join(' | '))

const vueFiles = [
  'src/App.vue',
  'src/components/Layout/index.vue',
  'src/components/Layout/Header.vue',
  'src/components/Layout/Footer.vue',
  'src/components/ThemeSwitcher/index.vue',
  'src/components/LocaleSwitcher/index.vue',
]
const sfcErrors = []
const compilerSfc = await import('@vue/compiler-sfc')
for (const file of vueFiles) {
  const filePath = path.join(caseDir, file)
  if (!fs.existsSync(filePath)) {
    sfcErrors.push(`${file}: 文件不存在`)
    continue
  }
  const source = fs.readFileSync(filePath, 'utf-8')
  try {
    const { descriptor, errors } = compilerSfc.parse(source, { filename: filePath })
    if (errors.length > 0) {
      sfcErrors.push(`${file}: ${errors.map((e) => e.message).join('; ')}`)
      continue
    }
    const script = compilerSfc.compileScript(descriptor, { id: path.basename(file) })
    const template = compilerSfc.compileTemplate({
      source: descriptor.template.content,
      filename: filePath,
      id: path.basename(file),
      compilerOptions: { bindingMetadata: script.bindings },
    })
    if (template.errors.length > 0) {
      sfcErrors.push(`${file}: ${template.errors.map((e) => e.message || e).join('; ')}`)
    }
  } catch (error) {
    sfcErrors.push(`${file}: ${error.message}`)
  }
}
check('生成的 vue 文件可编译', sfcErrors.length === 0, sfcErrors.join(' | '))

// ─────────── 6. 幂等性 ───────────
console.log('\n--- 6. 重复安装幂等性 ---')
const snapshot = `${caseDir}.snap`
fs.removeSync(snapshot)
fs.copySync(caseDir, snapshot)

await mobileHandler(true, caseDir)
if (layoutHandler) {
  await layoutHandler(caseDir)
}
const diff = execSync(`diff -r "${caseDir}" "${snapshot}" 2>&1 || true`).toString().trim()
check('重复执行 UI 库 + Layout 安装产物零差异', diff === '', diff.slice(0, 500))
fs.removeSync(snapshot)

// ─────────── 7. 无 body 属性的模板 ───────────
console.log('\n--- 7. 纯净模板视口处理 ---')
const bareDir = createCaseDir('mobile-bare')
await mobileHandler(true, bareDir)
const bareHtml = read(path.join(bareDir, 'index.html'))
check(
  '无属性 body 正常追加 ontouchstart',
  /<body ontouchstart="">/.test(bareHtml),
  bareHtml.match(/<body[^>]*>/)?.[0],
)
check(
  '重复执行 UI 库安装不产生重复属性/配置',
  (() => {
    const before = fs.readFileSync(path.join(bareDir, 'index.html'), 'utf-8')
    const viteBefore = fs.readFileSync(path.join(bareDir, 'vite.config.ts'), 'utf-8')
    return (
      (before.match(/ontouchstart/g) || []).length === 1 &&
      (viteBefore.match(/AntdvNextMobileResolver/g) || []).length === 2
    )
  })(),
)

fs.removeSync(outRoot)
console.log(`\nAntdv Next Mobile 验收: ${pass} 通过 / ${fail} 失败`)
process.exit(fail > 0 ? 1 : 0)
