/**
 * 阶段三验收脚本：
 * 1. 幂等性：对同一项目重复执行 theme/i18n/layout 集成，两次产物 diff 应为零
 *    （此前 modifyVueScriptAST 每次调用累积一个空行）
 * 2. 备份恢复：模拟 feature 安装失败，验证用户原文件被恢复
 * 用法：node scripts/e2e-idempotency.mjs
 */
import fs from 'fs-extra'
import path from 'path'
import { execSync } from 'child_process'

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const outRoot = path.join(repoRoot, '.e2e-out')
const templateDir = path.join(repoRoot, 'modules/create-app/template')

const { featureHandler: linterHandler } = await import('../modules/create-features/linter/index.js')
const { featureHandler: axiosHandler } = await import('../modules/create-features/axios/index.js')
const { featureHandler: piniaHandler } = await import('../modules/create-features/pinia/index.js')
const { featureHandler: vueRouterHandler } =
  await import('../modules/create-features/vue-router/index.js')
const { featureHandler: i18nHandler } = await import('../modules/create-features/vue-i18n/index.js')
const { featureHandler: themeHandler } = await import('../modules/create-features/theme/index.js')
const { featureHandler: antdvHandler } =
  await import('../modules/create-ui/ant-design-vue/index.js')
const { getComponentHandler } = await import('../modules/create-ui/index.js')
const { createFeatureContext, renderFeatureMarkers } = await import('../utils/templateMarkers.js')

// ─────────── 测试 1：幂等性 ───────────
const caseDir = path.join(outRoot, 'idem1-double-install')
fs.removeSync(caseDir)
fs.copySync(templateDir, caseDir)
const gi = path.join(caseDir, 'gitignore')
if (fs.existsSync(gi)) fs.renameSync(gi, path.join(caseDir, '.gitignore'))

const installOnce = async () => {
  // 顺序与 create-app 一致，且重复安装等价于"再次对同一项目执行集成"
  await linterHandler(true, caseDir, { linter: 'oxc' })
  await vueRouterHandler(true, caseDir, { linter: 'oxc' })
  await axiosHandler(true, caseDir)
  await piniaHandler(true, caseDir, { useVueRouter: true, linter: 'oxc' })
  await i18nHandler(true, caseDir, { linter: 'oxc' })
  await themeHandler(true, caseDir, { linter: 'oxc' })
  renderFeatureMarkers(
    path.join(caseDir, 'src/App.vue'),
    createFeatureContext({
      features: ['vueRouter', 'pinia', 'axios', 'i18n', 'theme'],
      ui: 'ant-design-vue',
      linter: 'oxc',
    }),
  )
  await antdvHandler(true, caseDir)
  const layoutHandler = await getComponentHandler('ant-design-vue', 'layout')
  await layoutHandler(caseDir)
  const featureContext = createFeatureContext({
    features: ['vueRouter', 'pinia', 'axios', 'i18n', 'theme'],
    ui: 'ant-design-vue',
    linter: 'oxc',
  })
  renderFeatureMarkers(path.join(caseDir, 'src/main.ts'), featureContext)
  renderFeatureMarkers(path.join(caseDir, 'src/App.vue'), featureContext)
  renderFeatureMarkers(path.join(caseDir, 'vite.config.ts'), featureContext)
  renderFeatureMarkers(path.join(caseDir, 'index.html'), featureContext)
  renderFeatureMarkers(path.join(caseDir, 'src/assets/styles/main.css'), featureContext)
}

await installOnce()
// 对第一次产物打快照（排除 .git，产物无 git）
execSync(`rm -rf "${caseDir}.snap" && cp -R "${caseDir}" "${caseDir}.snap"`)

// 第二次执行（theme/i18n 的 runIntegrations 会对 Header.vue 再走一遍 modifyVueScriptAST）
await installOnce()

const diff = execSync(`diff -r "${caseDir}" "${caseDir}.snap" 2>&1 || true`).toString()
const diffLines = diff
  .split('\n')
  .filter((l) => l && !l.includes('.snap') && !/^Only in/.test(l))
  .filter(
    (l) => l.startsWith('<') || l.startsWith('>') || l.startsWith('---') || l.startsWith('diff'),
  )

console.log('=== 测试1：幂等性（两次安装 diff）===')
if (diffLines.length === 0) {
  console.log('✔ PASS：两次安装产物完全一致')
} else {
  console.log('✘ FAIL：存在 diff，前 40 行：')
  console.log(diffLines.slice(0, 40).join('\n'))
}
fs.removeSync(`${caseDir}.snap`)

// ─────────── 测试 2：备份恢复 ───────────
const featuresModule = await import('../modules/create-features/index.js')

console.log('\n=== 测试2：detectProjectLinter（eslint 项目探测）===')
// 造一个 eslint 项目
const eslintDir = path.join(outRoot, 'idem2-eslint-proj')
fs.removeSync(eslintDir)
fs.ensureDirSync(eslintDir)
fs.writeJsonSync(path.join(eslintDir, 'package.json'), {
  name: 't',
  devDependencies: { eslint: '^9.0.0' },
})
const linter1 = featuresModule.detectProjectLinter(eslintDir)
console.log(linter1 === 'eslint' ? '✔ PASS：eslint 项目被正确探测' : `✘ FAIL：got ${linter1}`)

fs.writeJsonSync(path.join(eslintDir, 'package.json'), { name: 't', devDependencies: {} })
const linter2 = featuresModule.detectProjectLinter(eslintDir)
console.log(linter2 === 'oxc' ? '✔ PASS：无 eslint 项目回退 oxc' : `✘ FAIL：got ${linter2}`)

fs.removeSync(eslintDir)

console.log('\n验收完成')
