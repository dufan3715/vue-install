import fs from 'fs-extra'
import path from 'path'

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const outRoot = path.join(repoRoot, '.e2e-out')
let pass = 0,
  fail = 0
const check = (name, cond, detail = '') => {
  if (cond) {
    pass++
    console.log('✔', name)
  } else {
    fail++
    console.log('✘', name, detail)
  }
}

// ── 1. tailwind 尊重前置 @import（EP 先装、tailwind 后装的独立安装顺序）──
const twDir = path.join(outRoot, 's5-tw-order')
fs.removeSync(twDir)
fs.copySync(path.join(repoRoot, 'modules/create-app/template'), twDir)
const gi = path.join(twDir, 'gitignore')
if (fs.existsSync(gi)) fs.renameSync(gi, path.join(twDir, '.gitignore'))

const { featureHandler: ep } = await import('../modules/create-ui/element-plus/index.js')
const { featureHandler: tailwind } = await import('../modules/create-features/tailwindcss/index.js')

// 先 EP（向 main.css 前置 @import './element-plus.css'），后 tailwind
await ep(true, twDir)
await tailwind(true, twDir, { linter: 'oxc' })

const mainCss = fs.readFileSync(path.join(twDir, 'src/assets/styles/main.css'), 'utf-8')
const epImportPos = mainCss.indexOf("@import './element-plus.css';")
const twImportPos = mainCss.indexOf("@import 'tailwindcss';")
const customVariantPos = mainCss.indexOf('@custom-variant dark')
check(
  'tailwind @import 位于 EP @import 之前',
  twImportPos !== -1 && twImportPos < epImportPos,
  `tw=${twImportPos}, ep=${epImportPos}`,
)
check(
  '@custom-variant 位于所有 @import 之后',
  customVariantPos > epImportPos && customVariantPos > twImportPos,
)
// 逐行验证：所有 @import 行都在第一条非 @import 语句之前
const lines = mainCss.split('\n')
const firstNonImport = lines.findIndex(
  (l) =>
    l.trim() &&
    !l.trim().startsWith('@import') &&
    !l.trim().startsWith('/*') &&
    !l.trim().startsWith('*'),
)
const lastImport = lines.reduce((acc, l, i) => (l.trim().startsWith('@import') ? i : acc), -1)
check(
  '所有 @import 位于第一条其他语句之前（CSS 规范）',
  lastImport < firstNonImport,
  `lastImport=${lastImport}, firstNonImport=${firstNonImport}`,
)

// ── 2. 组件依赖降级实际抛错 ──
const bareDir = path.join(outRoot, 's5-bare')
fs.removeSync(bareDir)
fs.ensureDirSync(bareDir)
fs.writeJsonSync(path.join(bareDir, 'package.json'), { name: 'bare', dependencies: {} })

const { featureHandler: breadcrumb } =
  await import('../modules/create-ui/ant-design-vue/components/breadcrumb/index.js')
let threw = null
try {
  await breadcrumb(bareDir)
} catch (e) {
  threw = e
}
check(
  '无 vue-router 时 breadcrumb 明确报错',
  threw && threw.message.includes('vue-router'),
  threw?.message,
)

const { featureHandler: themeSwitcher } =
  await import('../modules/create-ui/ant-design-vue/components/theme-switcher/index.js')
threw = null
try {
  await themeSwitcher(bareDir)
} catch (e) {
  threw = e
}
check(
  '无 theme 时 theme-switcher 明确报错',
  threw && threw.message.includes('src/theme'),
  threw?.message,
)

const { featureHandler: localeSwitcher } =
  await import('../modules/create-ui/ant-design-vue/components/locale-switcher/index.js')
threw = null
try {
  await localeSwitcher(bareDir)
} catch (e) {
  threw = e
}
check(
  '无 i18n 时 locale-switcher 明确报错',
  threw && threw.message.includes('src/i18n'),
  threw?.message,
)

// 有依赖时正常安装
fs.removeSync(bareDir)
fs.ensureDirSync(path.join(bareDir, 'src/theme'))
fs.ensureDirSync(path.join(bareDir, 'src/i18n'))
fs.writeJsonSync(path.join(bareDir, 'package.json'), {
  name: 'ok',
  dependencies: { 'ant-design-vue': '^4.0.0', 'vue-router': '^5.0.0' },
})
await themeSwitcher(bareDir)
await localeSwitcher(bareDir)
await breadcrumb(bareDir)
check(
  '依赖齐全时三个组件正常复制',
  fs.existsSync(path.join(bareDir, 'src/components/ThemeSwitcher/index.vue')) &&
    fs.existsSync(path.join(bareDir, 'src/components/LocaleSwitcher/index.vue')) &&
    fs.existsSync(path.join(bareDir, 'src/components/Breadcrumb/index.vue')),
)

// ── 3. vant body 带属性场景 ──
const vantDir = path.join(outRoot, 's5-vant-body')
fs.removeSync(vantDir)
fs.copySync(path.join(repoRoot, 'modules/create-app/template'), vantDir)
// 模拟 body 带属性
const indexPath = path.join(vantDir, 'index.html')
let html = fs.readFileSync(indexPath, 'utf-8')
html = html.replace('<body>', '<body class="app">')
fs.writeFileSync(indexPath, html)

const { featureHandler: vant } = await import('../modules/create-ui/vant/index.js')
await vant(true, vantDir)
const vantHtml = fs.readFileSync(indexPath, 'utf-8')
check(
  'body 带属性时 ontouchstart 正确追加',
  vantHtml.includes('<body class="app" ontouchstart="">'),
  vantHtml.match(/<body[^>]*>/)?.[0],
)
check('viewport 不再禁止缩放', !vantHtml.includes('maximum-scale'))

fs.removeSync(outRoot)
console.log(`\n阶段五功能验收: ${pass} 通过 / ${fail} 失败`)
process.exit(fail > 0 ? 1 : 0)
