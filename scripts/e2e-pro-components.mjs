/**
 * Pro 高级组件集成验收脚本（离线，无需安装依赖）：
 * 1. 5 个 UI 库组合生成：依赖、App.vue Provider 包裹、不自动注入 init-ai
 * 2. 重复执行幂等性
 * 3. 无 UI 库时的报错
 * 4. 独立补装时自动检测 UI 库
 * 5. monorepo 子应用不写 init-ai scripts
 * 用法：node scripts/e2e-pro-components.mjs
 */
import crypto from 'crypto'
import fs from 'fs-extra'
import path from 'path'

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const outRoot = path.join(repoRoot, '.e2e-out/pro-components')
const templateDir = path.join(repoRoot, 'modules/create-app/template')

const { featureHandler: linterHandler } = await import('../modules/create-features/linter/index.js')
const { featureHandler: routerHandler } =
  await import('../modules/create-features/vue-router/index.js')
const { featureHandler: piniaHandler } = await import('../modules/create-features/pinia/index.js')
const { featureHandler: axiosHandler } = await import('../modules/create-features/axios/index.js')
const {
  PRO_PACKAGES,
  featureHandler: proHandler,
  getProPackageInfo,
} = await import('../modules/create-features/pro-components/index.js')
const { getComponentHandler, getUILibraryHandler } = await import('../modules/create-ui/index.js')
const { findProDependencies } = await import('../utils/proInitAi.js')
const { rewriteAntdvImportsForAntdvNext } = await import('../utils/antdvNextAdapter.js')
const { createFeatureContext, renderFeatureMarkers } = await import('../utils/templateMarkers.js')

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? '✔' : '✘'} ${name}${detail ? `：${detail}` : ''}`)
}

const hashFile = (file) =>
  crypto.createHash('md5').update(fs.readFileSync(file, 'utf-8')).digest('hex')

/**
 * 生成一个包含指定 UI 库与 Pro 组件的项目
 * @param {string} name - 目录名
 * @param {string} uiLibrary - UI 库目录名
 * @returns {Promise<string>} 项目目录
 */
async function generateProject(name, uiLibrary) {
  const dir = path.join(outRoot, name)
  fs.removeSync(dir)
  fs.copySync(templateDir, dir)
  const gi = path.join(dir, 'gitignore')
  if (fs.existsSync(gi)) fs.renameSync(gi, path.join(dir, '.gitignore'))

  await linterHandler(true, dir, { linter: 'oxc' })
  await routerHandler(true, dir, { linter: 'oxc' })
  await axiosHandler(true, dir)
  await piniaHandler(true, dir, { useVueRouter: true, linter: 'oxc' })

  // App 条件块先于 UI/Pro 求值，避免 Pro 被包进未选中的 UI 分支
  renderFeatureMarkers(
    path.join(dir, 'src/App.vue'),
    createFeatureContext({
      features: ['vueRouter', 'pinia', 'axios'],
      ui: uiLibrary,
      linter: 'oxc',
      pro: true,
    }),
  )

  const ui = await getUILibraryHandler(uiLibrary)
  await ui(true, dir)
  const layoutLib = uiLibrary === 'antdv-next' ? 'ant-design-vue' : uiLibrary
  const layout = await getComponentHandler(layoutLib, 'layout')
  if (layout) {
    await layout(dir)
    if (uiLibrary === 'antdv-next') {
      rewriteAntdvImportsForAntdvNext(path.join(dir, 'src'))
    }
  }

  await proHandler(true, dir, { uiLibrary })
  const featureContext = createFeatureContext({
    features: ['vueRouter', 'pinia', 'axios'],
    ui: uiLibrary,
    linter: 'oxc',
  })
  renderFeatureMarkers(path.join(dir, 'src/main.ts'), featureContext)
  renderFeatureMarkers(path.join(dir, 'src/App.vue'), featureContext)
  renderFeatureMarkers(path.join(dir, 'vite.config.ts'), featureContext)
  renderFeatureMarkers(path.join(dir, 'index.html'), featureContext)
  renderFeatureMarkers(path.join(dir, 'src/assets/styles/main.css'), featureContext)
  return dir
}

// ─────────── 1. 五个 UI 库组合 ───────────
const cases = [
  ['ant-design-vue', 'ant-design-vue'],
  ['antdv-next', 'antdv-next'],
  ['antdv-next-mobile', '@antdv-next/mobile'],
  ['element-plus', 'element-plus'],
  ['vant', 'vant'],
]

for (const [uiLibrary, expectedKey] of cases) {
  const info = PRO_PACKAGES[expectedKey]
  const dir = await generateProject(`case-${uiLibrary}`, uiLibrary)
  const pkg = fs.readJsonSync(path.join(dir, 'package.json'))
  const appVue = fs.readFileSync(path.join(dir, 'src/App.vue'), 'utf-8')

  check(`[${uiLibrary}] 依赖 ${info.package}`, Boolean(pkg.dependencies[info.package]))
  const proDeps = findProDependencies(path.join(dir, 'package.json'))
  check(
    `[${uiLibrary}] init-ai 依赖版本可解析`,
    proDeps.some((dep) => dep.name === info.package && Boolean(dep.version)),
    JSON.stringify(proDeps),
  )
  check(
    `[${uiLibrary}] App.vue Provider 包裹`,
    appVue.includes('<ProComponentProvider') && appVue.includes('</ProComponentProvider>'),
  )
  check(`[${uiLibrary}] Provider import`, appVue.includes(`from '${info.package}'`))
  const supportsConfigProvider = uiLibrary === 'ant-design-vue' || uiLibrary === 'antdv-next'
  if (supportsConfigProvider) {
    check(`[${uiLibrary}] ConfigProvider 存在`, appVue.includes('<a-config-provider'))
    check(
      `[${uiLibrary}] ConfigProvider 包裹 Provider`,
      appVue.indexOf('<a-config-provider') < appVue.indexOf('<ProComponentProvider'),
    )
    const layoutVue = fs.readFileSync(path.join(dir, 'src/components/Layout/index.vue'), 'utf-8')
    check(
      `[${uiLibrary}] Layout 默认间距使用 :where 降低权重`,
      layoutVue.includes(':where(.layout-content > :first-child)'),
    )
    check(
      `[${uiLibrary}] 无 i18n 时 dayjs 默认 zh-cn`,
      appVue.includes("dayjs.locale('zh-cn')") &&
        appVue.includes("import 'dayjs/locale/zh-cn'") &&
        Boolean(pkg.dependencies.dayjs),
    )
  } else {
    check(`[${uiLibrary}] 不使用 antd ConfigProvider`, !appVue.includes('<a-config-provider'))
  }
  check(
    `[${uiLibrary}] 不自动写入 init-pro-ai`,
    !fs.existsSync(path.join(dir, 'scripts/init-pro-ai.mjs')) &&
      !pkg.scripts['pro:init-ai'] &&
      !(pkg.scripts.prepare || '').includes('init-ai'),
  )
  check(
    `[${uiLibrary}] API 类型随 request 安装`,
    fs.existsSync(path.join(dir, 'src/utils/request/API.d.ts')) &&
      !fs.existsSync(path.join(dir, 'src/api/API.d.ts')),
  )

  // 幂等性
  const before = [hashFile(path.join(dir, 'package.json')), hashFile(path.join(dir, 'src/App.vue'))]
  await proHandler(true, dir, { uiLibrary })
  const after = [hashFile(path.join(dir, 'package.json')), hashFile(path.join(dir, 'src/App.vue'))]
  check(`[${uiLibrary}] 重复执行幂等`, JSON.stringify(before) === JSON.stringify(after))
}

// ─────────── 2. 无 UI 库报错 ───────────
const noUIDir = path.join(outRoot, 'case-no-ui')
fs.removeSync(noUIDir)
fs.copySync(templateDir, noUIDir)
const noUIGi = path.join(noUIDir, 'gitignore')
if (fs.existsSync(noUIGi)) fs.renameSync(noUIGi, path.join(noUIDir, '.gitignore'))
try {
  await proHandler(true, noUIDir)
  check('无 UI 库时报错', false, '未抛出异常')
} catch (error) {
  check('无 UI 库时报错', /未检测到基础 UI 库/.test(error.message), error.message)
}

// ─────────── 3. 独立补装自动检测 UI 库 ───────────
const autoDir = path.join(outRoot, 'case-auto-detect')
fs.removeSync(autoDir)
fs.copySync(templateDir, autoDir)
const autoGi = path.join(autoDir, 'gitignore')
if (fs.existsSync(autoGi)) fs.renameSync(autoGi, path.join(autoDir, '.gitignore'))
const vantUI = await getUILibraryHandler('vant')
await vantUI(true, autoDir)
await proHandler(true, autoDir)
const autoPkg = fs.readJsonSync(path.join(autoDir, 'package.json'))
check('自动检测 Vant 并安装 vant-pro', Boolean(autoPkg.dependencies['@qin-ui/vant-pro']))
check(
  'getProPackageInfo 归一化移动端标识',
  getProPackageInfo('antdv-next-mobile')?.package === '@qin-ui/antdv-next-mobile-pro',
)

// ─────────── 4. monorepo 根脚本注入 ───────────
const monoRoot = path.join(outRoot, 'mono-root')
const monoApp = path.join(monoRoot, 'apps/pc')
fs.removeSync(monoRoot)
fs.ensureDirSync(monoApp)
fs.writeJsonSync(path.join(monoRoot, 'package.json'), {
  name: 'mono',
  scripts: { prepare: 'husky' },
  devDependencies: { husky: '^9.1.7' },
})
fs.writeJsonSync(path.join(monoApp, 'package.json'), {
  name: 'pc',
  dependencies: { vant: '^4.10.2' },
})
fs.ensureDirSync(path.join(monoApp, 'src'))
fs.writeFileSync(
  path.join(monoApp, 'src/App.vue'),
  '<template>\n  <div>app</div>\n</template>\n',
  'utf-8',
)
await proHandler(true, monoApp, { uiLibrary: 'vant' })
const monoRootPkg = fs.readJsonSync(path.join(monoRoot, 'package.json'))
const monoAppPkg = fs.readJsonSync(path.join(monoApp, 'package.json'))
check(
  'monorepo 根不写 init-ai 脚本',
  !fs.existsSync(path.join(monoRoot, 'scripts/init-pro-ai.mjs')),
)
check(
  'monorepo 子应用不写 init-ai / prepare',
  !monoAppPkg.scripts?.['pro:init-ai'] && !monoAppPkg.scripts?.prepare,
)
check('monorepo 根 prepare 保持 husky', monoRootPkg.scripts.prepare === 'husky')

// ─────────── 汇总 ───────────
const failed = results.filter((r) => !r.ok)
console.log(`\nPro 组件验收：${results.length - failed.length} 通过 / ${failed.length} 失败`)
if (failed.length > 0) {
  for (const item of failed) console.error(`✘ ${item.name} ${item.detail}`)
  process.exit(1)
}
