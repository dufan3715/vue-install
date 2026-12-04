/**
 * 端到端验收脚本：绕过交互层，直接驱动 create-app 的 applyFeatures 生成典型组合项目
 * 用法：node scripts/e2e-generate.mjs
 */
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const outRoot = path.join(repoRoot, '.e2e-out')

// 动态导入 create-app 内部模块（createFeatureConfig 未导出，通过子进程运行 bin 不现实，
// 这里直接复制模板 + 调 applyFeatures 的等价路径：改用 create-app/index.js 的内部结构不可行，
// 因此采用“复制模板 + 手动按新顺序调用各 featureHandler”的忠实模拟）
const { featureHandler: linterHandler } = await import('../modules/create-features/linter/index.js')
const { featureHandler: vueRouterHandler } =
  await import('../modules/create-features/vue-router/index.js')
const { featureHandler: axiosHandler } = await import('../modules/create-features/axios/index.js')
const { featureHandler: piniaHandler } = await import('../modules/create-features/pinia/index.js')
const { featureHandler: i18nHandler } = await import('../modules/create-features/vue-i18n/index.js')
const { featureHandler: themeHandler } = await import('../modules/create-features/theme/index.js')
const { featureHandler: jsxHandler } = await import('../modules/create-features/jsx/index.js')
const { featureHandler: tailwindHandler } =
  await import('../modules/create-features/tailwindcss/index.js')
const { createFeatureContext, renderFeatureMarkers } = await import('../utils/templateMarkers.js')

const singleTemplate = path.join(repoRoot, 'modules/create-app/template')

async function buildApp(name, answers) {
  const targetDir = path.join(outRoot, name)
  fs.removeSync(targetDir)
  fs.copySync(singleTemplate, targetDir)
  const gitignore = path.join(targetDir, 'gitignore')
  if (fs.existsSync(gitignore)) fs.renameSync(gitignore, path.join(targetDir, '.gitignore'))

  const selected = [...(answers.baseFeatures || []), ...(answers.styleTools || [])]
  const useVueRouter = selected.includes('vueRouter')
  const linter = answers.linter || 'oxc'

  // 与 create-app/index.js applyFeatures 新顺序完全一致
  await linterHandler(true, targetDir, { linter })
  await vueRouterHandler(useVueRouter, targetDir, { linter })
  if (!useVueRouter) {
    fs.removeSync(path.join(targetDir, 'src/views'))
    fs.writeFileSync(
      path.join(targetDir, 'src/App.vue'),
      '<template>\n  <h1>Hello World</h1>\n</template>\n',
    )
  }
  await axiosHandler(selected.includes('axios'), targetDir)
  await piniaHandler(selected.includes('pinia'), targetDir, { useVueRouter, linter })
  await i18nHandler(selected.includes('i18n'), targetDir, { linter })
  await themeHandler(selected.includes('theme'), targetDir, { linter })
  await jsxHandler(selected.includes('jsx'), targetDir, { linter })
  await tailwindHandler(selected.includes('tailwindcss'), targetDir, { linter })

  const featureContext = createFeatureContext({
    features: answers.baseFeatures,
    styleTools: answers.styleTools,
    ui: 'none',
    linter,
  })
  renderFeatureMarkers(path.join(targetDir, 'src/main.ts'), featureContext)
  renderFeatureMarkers(path.join(targetDir, 'src/App.vue'), featureContext)
  renderFeatureMarkers(path.join(targetDir, 'vite.config.ts'), featureContext)
  renderFeatureMarkers(path.join(targetDir, 'index.html'), featureContext)
  renderFeatureMarkers(path.join(targetDir, 'src/assets/styles/main.css'), featureContext)
  console.log(`✔ ${name} 生成完成`)
  return targetDir
}

// 仅清理本脚本自身的测试用例目录
for (const dir of [
  'case1-pinia-no-axios',
  'case2-no-router-eslint',
  'case3-full-default',
  'case4-eslint-router',
]) {
  fs.removeSync(path.join(outRoot, dir))
}

// 组合1：P0-1 场景 —— pinia 选中 + axios 取消（原缺陷：必然 TS2307）
await buildApp('case1-pinia-no-axios', {
  linter: 'oxc',
  baseFeatures: ['vueRouter', 'pinia'],
  styleTools: [],
})

// 组合2：P0-2/P0-4 场景 —— 无 router + eslint 模式
await buildApp('case2-no-router-eslint', {
  linter: 'eslint',
  baseFeatures: ['pinia', 'axios'],
  styleTools: [],
})

// 组合3：全默认组合（router+pinia+axios+jsx+tailwind）
await buildApp('case3-full-default', {
  linter: 'oxc',
  baseFeatures: ['vueRouter', 'pinia', 'axios', 'jsx'],
  styleTools: ['tailwindcss'],
})

console.log('全部生成完成：', outRoot)

// 组合4：P0-2 场景 —— eslint + vue-router（验证 definePage globals 与 .prettierignore 注入）
await buildApp('case4-eslint-router', {
  linter: 'eslint',
  baseFeatures: ['vueRouter', 'pinia', 'axios'],
  styleTools: [],
})

// ── 产物断言：src 内无 README（文档已收敛到 .agents/skills/，此断言防回潮） ──
const readmeStrays = []
for (const dir of fs.readdirSync(outRoot)) {
  const srcDir = path.join(outRoot, dir, 'src')
  if (!fs.existsSync(srcDir)) continue
  fs.readdirSync(srcDir, { recursive: true }).forEach((f) => {
    if (String(f).endsWith('README.md')) readmeStrays.push(`${dir}/src/${f}`)
  })
}
if (readmeStrays.length > 0) {
  console.error(`✘ src 内发现 README 残留：${readmeStrays.join(', ')}`)
  process.exit(1)
}
console.log('✔ 产物断言：src 内无 README 残留')
