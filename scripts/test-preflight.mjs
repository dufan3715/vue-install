/**
 * @file 单独选择功能的前置检查、依赖拦截与二次确认测试脚本
 * @description 验证 checkProjectEnvironment、checkFeatureRequirements、getFeatureManifest 与 runPreflightAndConfirm。
 * 用法：node scripts/test-preflight.mjs
 */

import fs from 'fs-extra'
import path from 'path'
import { getFeatureManifest } from '../utils/featureManifest.js'
import {
  checkFeatureRequirements,
  checkProjectEnvironment,
  runPreflightAndConfirm,
} from '../utils/preflightConfirm.js'

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const testTmpDir = path.join(repoRoot, '.e2e-out/test-preflight')

let pass = 0
let fail = 0

function check(name, cond, detail = '') {
  if (cond) {
    pass++
    console.log(`✔ ${name}`)
  } else {
    fail++
    console.log(`✘ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

// 准备测试临时目录
fs.removeSync(testTmpDir)
fs.ensureDirSync(testTmpDir)

console.log('\n--- 1. 功能清单元数据完整性 (Manifest) ---')
const expectedChoices = [
  'feature:vue-router',
  'feature:pinia',
  'feature:vue-i18n',
  'feature:theme',
  'feature:tailwindcss',
  'feature:less',
  'feature:sass',
  'feature:axios',
  'feature:jsx',
  'ui-lib:ant-design-vue',
  'ui-lib:antdv-next',
  'ui-lib:antdv-next-mobile',
  'ui-lib:element-plus',
  'ui-lib:vant',
  'ui-comp:ant-design-vue:breadcrumb',
  'ui-comp:ant-design-vue:layout',
  'ui-comp:ant-design-vue:locale-switcher',
  'ui-comp:ant-design-vue:theme-switcher',
  'ui-comp:antdv-next-mobile:layout',
  'ui-comp:antdv-next-mobile:theme-switcher',
  'ui-comp:antdv-next-mobile:locale-switcher',
  'ui-comp:vant:layout',
  'create-hooks:use-dict',
  'create-components:mask-text',
]

for (const choice of expectedChoices) {
  const manifest = getFeatureManifest(choice)
  check(
    `Manifest 存在且包含完整字段: ${choice}`,
    Boolean(
      manifest &&
      manifest.name &&
      manifest.description &&
      manifest.requires &&
      manifest.effects &&
      Array.isArray(manifest.effects.creates) &&
      Array.isArray(manifest.effects.modifies) &&
      Array.isArray(manifest.effects.dependencies),
    ),
  )
}

console.log('\n--- 2. 项目基础环境拦截 (checkProjectEnvironment) ---')
const emptyDir = path.join(testTmpDir, 'empty')
fs.ensureDirSync(emptyDir)
const emptyRes = checkProjectEnvironment(emptyDir)
check('空目录拦截（无 package.json）', !emptyRes.valid && emptyRes.message.includes('package.json'))

const noViteDir = path.join(testTmpDir, 'no-vite')
fs.ensureDirSync(noViteDir)
fs.writeJsonSync(path.join(noViteDir, 'package.json'), { dependencies: { vue: '^3.5.0' } })
const noViteRes = checkProjectEnvironment(noViteDir)
check('缺少 vite.config 拦截', !noViteRes.valid && noViteRes.message.includes('vite.config'))

const noVueDir = path.join(testTmpDir, 'no-vue')
fs.ensureDirSync(noVueDir)
fs.writeJsonSync(path.join(noVueDir, 'package.json'), { dependencies: { react: '^18.0.0' } })
fs.writeFileSync(path.join(noVueDir, 'vite.config.ts'), 'export default {}')
const noVueRes = checkProjectEnvironment(noVueDir)
check('缺少 vue 依赖拦截', !noVueRes.valid && noVueRes.message.includes('vue 依赖'))

const validVueDir = path.join(testTmpDir, 'valid-vue')
fs.ensureDirSync(validVueDir)
fs.writeJsonSync(path.join(validVueDir, 'package.json'), { dependencies: { vue: '^3.5.0' } })
fs.writeFileSync(path.join(validVueDir, 'vite.config.ts'), 'export default {}')
const validVueRes = checkProjectEnvironment(validVueDir)
check('合法 Vue 3 + Vite 项目检测通过', validVueRes.valid === true)

console.log('\n--- 3. 前置依赖拦截校验 (checkFeatureRequirements) ---')
// ThemeSwitcher 依赖 ant-design-vue/antdv-next 以及 src/theme
const themeSwitcherManifest = getFeatureManifest('ui-comp:ant-design-vue:theme-switcher')
const noDepsRes = checkFeatureRequirements(validVueDir, themeSwitcherManifest.requires)
check(
  'ThemeSwitcher 在空白 Vue 项目中被拦截',
  !noDepsRes.satisfied && noDepsRes.missing.length === 2,
  `missing: ${noDepsRes.missing.join(', ')}`,
)

// 给 validVueDir 添加 ant-design-vue 依赖
const pkgWithAntd = fs.readJsonSync(path.join(validVueDir, 'package.json'))
pkgWithAntd.dependencies['ant-design-vue'] = '^4.2.6'
fs.writeJsonSync(path.join(validVueDir, 'package.json'), pkgWithAntd)

const stillNoThemeDirRes = checkFeatureRequirements(validVueDir, themeSwitcherManifest.requires)
check(
  '已有 ant-design-vue 但缺少 src/theme 目录仍被拦截',
  !stillNoThemeDirRes.satisfied && stillNoThemeDirRes.missing.some((m) => m.includes('src/theme')),
)

// 创建 src/theme 目录
fs.ensureDirSync(path.join(validVueDir, 'src/theme'))
const satisfiedRes = checkFeatureRequirements(validVueDir, themeSwitcherManifest.requires)
check('依赖和目录均满足时通过校验', satisfiedRes.satisfied === true)

console.log('\n--- 4. 二次确认流程 (runPreflightAndConfirm) ---')
async function testConfirmFlow() {
  // 非法环境直接拦截不弹窗
  const blockEnv = await runPreflightAndConfirm('feature:vue-router', { targetDir: emptyDir })
  check(
    'runPreflightAndConfirm 环境不合法时安全终止',
    blockEnv.ok === false && blockEnv.reason === 'env_invalid',
  )

  // 缺少依赖直接拦截不弹窗
  const blockDeps = await runPreflightAndConfirm('ui-comp:ant-design-vue:breadcrumb', {
    targetDir: validVueDir,
  })
  check(
    'runPreflightAndConfirm 缺少 vue-router 前置包拦截',
    blockDeps.ok === false && blockDeps.reason === 'deps_missing',
  )

  // 依赖满足，用户取消
  const cancelFlow = await runPreflightAndConfirm('feature:theme', {
    targetDir: validVueDir,
    promptConfirm: async () => false,
  })
  check(
    '用户取消时返回 user_cancelled',
    cancelFlow.ok === false && cancelFlow.reason === 'user_cancelled',
  )

  // 依赖满足，用户确认
  const approveFlow = await runPreflightAndConfirm('feature:theme', {
    targetDir: validVueDir,
    promptConfirm: async () => true,
  })
  check(
    '用户确认时通过校验并返回 targetDir',
    approveFlow.ok === true && approveFlow.targetDir === validVueDir,
  )
}

await testConfirmFlow()

// 清理测试目录
fs.removeSync(testTmpDir)

console.log(`\n测试统计: 通过 ${pass} 项, 失败 ${fail} 项`)
if (fail > 0) {
  process.exit(1)
}
