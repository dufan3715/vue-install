/**
 * 独立补装 i18n 到 antdv-next 项目（F2）
 * 用法：node scripts/e2e-i18n-antdv-next.mjs
 */
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const targetDir = path.join(repoRoot, '.e2e-out/i18n-antdv-next')

const { featureHandler: linterHandler } = await import('../modules/create-features/linter/index.js')
const { featureHandler: vueRouterHandler } =
  await import('../modules/create-features/vue-router/index.js')
const { featureHandler: i18nHandler } = await import('../modules/create-features/vue-i18n/index.js')
const { getUILibraryHandler, getComponentHandler } = await import('../modules/create-ui/index.js')
const { rewriteAntdvImportsForAntdvNext } = await import('../utils/antdvNextAdapter.js')
const { createFeatureContext, renderFeatureMarkers } = await import('../utils/templateMarkers.js')

let passed = 0
let failed = 0
const check = (name, ok) => {
  if (ok) {
    console.log(`✔ ${name}`)
    passed++
  } else {
    console.error(`✘ ${name}`)
    failed++
  }
}

fs.removeSync(targetDir)
fs.copySync(path.join(repoRoot, 'modules/create-app/template'), targetDir)
const gitignore = path.join(targetDir, 'gitignore')
if (fs.existsSync(gitignore)) fs.renameSync(gitignore, path.join(targetDir, '.gitignore'))

await linterHandler(true, targetDir, { linter: 'oxc' })
await vueRouterHandler(true, targetDir, { linter: 'oxc' })

const uiHandler = await getUILibraryHandler('antdv-next')
await uiHandler(true, targetDir)
const layoutHandler = await getComponentHandler('ant-design-vue', 'layout')
await layoutHandler(targetDir)
rewriteAntdvImportsForAntdvNext(path.join(targetDir, 'src'))

// 对齐 create-app：先求值 App/main/vite 条件块，模拟已生成项目
const context = createFeatureContext({
  features: ['vueRouter'],
  ui: 'antdv-next',
  linter: 'oxc',
})
for (const file of [
  'src/App.vue',
  'src/main.ts',
  'vite.config.ts',
  'index.html',
  'src/assets/styles/main.css',
]) {
  renderFeatureMarkers(path.join(targetDir, file), context)
}

await i18nHandler(true, targetDir, { linter: 'oxc' })

const appVue = fs.readFileSync(path.join(targetDir, 'src/App.vue'), 'utf-8')
const headerVue = fs.readFileSync(path.join(targetDir, 'src/components/Layout/Header.vue'), 'utf-8')

check('antdv-next locale 使用 dist/locale', appVue.includes('antdv-next/dist/locale/'))
check('不注入 ant-design-vue locale', !appVue.includes('ant-design-vue/es/locale'))
check('i18n locale 映射存在', appVue.includes('antdLocaleMap') && appVue.includes('watchEffect('))
check('Header 注入 LocaleSwitcher', headerVue.includes('LocaleSwitcher'))
check(
  'LocaleSwitcher 组件文件存在',
  fs.existsSync(path.join(targetDir, 'src/components/LocaleSwitcher/index.vue')),
)
check('无模板标记残留', !appVue.includes('#i18n') && !appVue.includes('#feature'))

console.log(`\nF2 验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
fs.removeSync(targetDir)
