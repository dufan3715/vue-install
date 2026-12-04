/**
 * @file 生成项目的构建验收脚本（典型组合 pnpm install + pnpm build）
 * @description
 * 按功能组合生成真实项目并执行构建（`vue-tsc -b` 类型检查 + `vite build`），
 * 覆盖 oxc / eslint 两套规范、全部 UI 库与 i18n / theme / jsx / tailwind 联动。
 * 依赖网络与 pnpm，首次运行较慢；pnpm store 复用到系统临时目录，后续运行较快。
 *
 * 用法：
 *   node scripts/e2e-build.mjs                # 全部组合
 *   node scripts/e2e-build.mjs b-mobile       # 仅指定组合
 *   node scripts/e2e-build.mjs --keep         # 保留生成目录（便于排查构建失败）
 */

import { execSync } from 'child_process'
import fs from 'fs-extra'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outRoot = path.join(repoRoot, '.e2e-out/build')
// store 放在系统临时目录：既不污染仓库，也能在多次运行间复用依赖
const pnpmStoreDir = path.join(os.tmpdir(), 'vue-install-e2e-pnpm-store')

const args = process.argv.slice(2)
const keepArtifacts = args.includes('--keep')
const onlyCases = args.filter((arg) => !arg.startsWith('--'))

/**
 * 构建组合定义
 * @type {Array<object>}
 */
const CASES = [
  {
    name: 'b-mobile',
    ui: 'antdv-next-mobile',
    linter: 'oxc',
    i18n: true,
    theme: true,
    tailwind: true,
    note: '移动端 UI 库 + i18n/theme/tailwind',
  },
  {
    name: 'b-antd',
    ui: 'ant-design-vue',
    linter: 'eslint',
    i18n: true,
    theme: true,
    note: 'Ant Design Vue + ESLint 规范',
  },
  {
    name: 'b-antd-lite',
    ui: 'ant-design-vue',
    linter: 'oxc',
    i18n: false,
    theme: false,
    note: 'Ant Design Vue + 无 i18n/theme 基础组合',
  },
  {
    name: 'b-no-pinia',
    ui: 'ant-design-vue',
    linter: 'oxc',
    i18n: false,
    theme: false,
    noPinia: true,
    note: 'Ant Design Vue + Layout，未安装 Pinia',
  },
  {
    name: 'b-antdv-next',
    ui: 'antdv-next',
    linter: 'oxc',
    i18n: false,
    theme: true,
    jsx: true,
    note: 'antdv-next（包引用改写）+ JSX',
  },
  {
    name: 'b-ep',
    ui: 'element-plus',
    linter: 'oxc',
    i18n: false,
    theme: false,
    tailwind: true,
    note: 'Element Plus + Tailwind',
  },
  {
    name: 'b-vant',
    ui: 'vant',
    linter: 'oxc',
    i18n: true,
    theme: true,
    note: 'Vant + i18n/theme',
  },
  {
    name: 'b-pro-antd',
    ui: 'ant-design-vue',
    linter: 'oxc',
    i18n: true,
    theme: true,
    pro: true,
    note: 'Ant Design Vue + Pro 高级组件（Provider）',
  },
  {
    name: 'b-pro-next',
    ui: 'antdv-next',
    linter: 'oxc',
    i18n: true,
    theme: true,
    pro: true,
    note: 'Antdv Next + Pro 高级组件',
  },
  {
    name: 'b-pro-mobile',
    ui: 'antdv-next-mobile',
    linter: 'oxc',
    i18n: true,
    theme: true,
    pro: true,
    note: 'Antdv Next Mobile + Pro 高级组件',
  },
]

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
const { getComponentHandler, getUILibraryHandler } = await import('../modules/create-ui/index.js')
const { rewriteAntdvImportsForAntdvNext } = await import('../utils/antdvNextAdapter.js')
const { injectBrowserSupport, resolveBrowserBaseline } = await import('../utils/browserSupport.js')
const { createFeatureContext, renderFeatureMarkers } = await import('../utils/templateMarkers.js')
const { featureHandler: proComponentsHandler } =
  await import('../modules/create-features/pro-components/index.js')

/**
 * 按 create-app 的执行顺序生成项目
 * @param {object} spec - 组合定义
 */
async function generateProject(spec) {
  const targetDir = path.join(outRoot, spec.name)
  fs.removeSync(targetDir)
  fs.copySync(path.join(repoRoot, 'modules/create-app/template'), targetDir)

  const { baseline } = resolveBrowserBaseline({
    styleTools: spec.tailwind ? ['tailwindcss'] : [],
    uiLibrary: spec.ui,
  })
  injectBrowserSupport(path.join(targetDir, 'index.html'), baseline)

  const gitignore = path.join(targetDir, 'gitignore')
  if (fs.existsSync(gitignore)) {
    fs.renameSync(gitignore, path.join(targetDir, '.gitignore'))
  }

  const linter = spec.linter || 'oxc'
  await linterHandler(true, targetDir, { linter })
  await vueRouterHandler(true, targetDir, { linter })
  await axiosHandler(true, targetDir)
  if (!spec.noPinia) {
    await piniaHandler(true, targetDir, { useVueRouter: true, linter })
  }
  await i18nHandler(Boolean(spec.i18n), targetDir, { linter })
  await themeHandler(Boolean(spec.theme), targetDir, { linter })
  await jsxHandler(Boolean(spec.jsx), targetDir, { linter })
  await tailwindHandler(Boolean(spec.tailwind), targetDir, { linter })

  // 与 create-app 一致：App 条件块在 UI/Layout/Pro 之前求值，避免包裹进未选中的 UI 分支
  const features = ['vueRouter', 'axios']
  if (!spec.noPinia) features.push('pinia')
  if (spec.i18n) features.push('i18n')
  if (spec.theme) features.push('theme')
  if (spec.jsx) features.push('jsx')
  const featureContext = createFeatureContext({
    features,
    styleTools: spec.tailwind ? ['tailwindcss'] : [],
    ui: spec.ui,
    linter: spec.linter || 'oxc',
    pro: Boolean(spec.pro),
  })
  renderFeatureMarkers(path.join(targetDir, 'src/App.vue'), featureContext)

  const uiHandler = await getUILibraryHandler(spec.ui)
  if (!uiHandler) {
    throw new Error(`未找到 UI 库处理器: ${spec.ui}`)
  }
  await uiHandler(true, targetDir)

  // 与 create-app 一致：antdv-next 复用 ant-design-vue 的组件模板并改写包引用
  const layoutLib = spec.ui === 'antdv-next' ? 'ant-design-vue' : spec.ui
  const layoutHandler = await getComponentHandler(layoutLib, 'layout')
  if (layoutHandler) {
    await layoutHandler(targetDir)
    if (spec.ui === 'antdv-next') {
      rewriteAntdvImportsForAntdvNext(path.join(targetDir, 'src'))
    }
  }

  // 与 create-app 一致：main.ts/vite.config.ts 在功能集成结束后按最终选项求值
  renderFeatureMarkers(path.join(targetDir, 'src/main.ts'), featureContext)
  renderFeatureMarkers(path.join(targetDir, 'vite.config.ts'), featureContext)
  renderFeatureMarkers(path.join(targetDir, 'index.html'), featureContext)
  renderFeatureMarkers(path.join(targetDir, 'src/assets/styles/main.css'), featureContext)

  // 模板条件标记必须全部清理
  const markerFiles = [
    path.join(targetDir, 'src/main.ts'),
    path.join(targetDir, 'src/App.vue'),
    path.join(targetDir, 'vite.config.ts'),
    path.join(targetDir, 'index.html'),
    path.join(targetDir, 'src/assets/styles/main.css'),
    path.join(targetDir, 'src/components/Layout/Header.vue'),
    path.join(targetDir, 'src/components/Layout/index.vue'),
  ]
  for (const markerFile of markerFiles) {
    if (fs.existsSync(markerFile) && fs.readFileSync(markerFile, 'utf-8').includes('#feature:')) {
      throw new Error(`${spec.name}: ${path.basename(markerFile)} 残留 #feature: 标记`)
    }
  }

  // F1：Header 必须按 Pinia 实际安装情况生成静态分支
  const headerPath = path.join(targetDir, 'src/components/Layout/Header.vue')
  if (fs.existsSync(headerPath)) {
    const header = fs.readFileSync(headerPath, 'utf-8')
    if (spec.noPinia) {
      if (header.includes('useUserStore')) {
        throw new Error(`${spec.name}: 未安装 Pinia 时 Header.vue 仍引用 useUserStore`)
      }
      if (!header.includes("from 'vue-router'")) {
        throw new Error(`${spec.name}: 未安装 Pinia 时 Header.vue 缺少路由兜底`)
      }
    } else if (spec.ui === 'ant-design-vue' || spec.ui === 'antdv-next') {
      if (!header.includes("from '@/stores/useUserStore'")) {
        throw new Error(`${spec.name}: 安装 Pinia 时 Header.vue 未静态引用 useUserStore`)
      }
      if (header.includes('import(')) {
        throw new Error(`${spec.name}: Header.vue 仍存在动态 import`)
      }
    }
  }

  // F8：VITE_SERVICE_URL 是 URL 字符串，env 声明不能写成 number
  const viteEnvPath = path.join(targetDir, 'src/vite-env.d.ts')
  if (fs.existsSync(viteEnvPath)) {
    const viteEnv = fs.readFileSync(viteEnvPath, 'utf-8')
    if (
      !viteEnv.includes('readonly VITE_SERVICE_URL: string') ||
      viteEnv.includes('readonly VITE_SERVICE_URL: number')
    ) {
      throw new Error(`${spec.name}: VITE_SERVICE_URL 类型声明错误`)
    }
  }

  // F4：Element Plus 没有 Layout 模板，不能生成 Layout 目录或 ui-layout 文档
  if (spec.ui === 'element-plus') {
    if (fs.existsSync(path.join(targetDir, 'src/components/Layout'))) {
      throw new Error(`${spec.name}: Element Plus 不应生成 Layout 组件`)
    }
    const agentsPath = path.join(targetDir, 'AGENTS.md')
    if (fs.existsSync(agentsPath) && fs.readFileSync(agentsPath, 'utf-8').includes('ui-layout')) {
      throw new Error(`${spec.name}: Element Plus 不应登记 ui-layout`)
    }
  }

  // 与 create-app 一致：Pro 高级组件跟随所选 UI 库安装
  if (spec.pro) {
    await proComponentsHandler(true, targetDir, { uiLibrary: spec.ui })
  }

  // 与 create-app 一致：项目名写入 package.json
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.name = spec.name
  packageJson.version = '0.0.0'
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

  return targetDir
}

/**
 * 执行命令并返回输出（失败时抛出含输出的错误）
 * @param {string} command - 命令
 * @param {string} cwd - 工作目录
 * @returns {string} 命令输出
 */
function run(command, cwd) {
  return execSync(command, {
    cwd,
    encoding: 'utf-8',
    stdio: 'pipe',
    timeout: 10 * 60 * 1000,
    maxBuffer: 32 * 1024 * 1024,
  })
}

/**
 * 输出末尾若干行（构建失败时定位问题）
 * @param {string} text - 文本
 * @param {number} [lines=25] - 行数
 * @returns {string} 截断文本
 */
function tail(text, lines = 25) {
  return String(text || '')
    .trim()
    .split('\n')
    .slice(-lines)
    .join('\n')
}

async function main() {
  // 未安装 pnpm 时跳过（本项目以 pnpm 为包管理器）
  try {
    run('pnpm -v', repoRoot)
  } catch {
    console.log('⚠ 未检测到 pnpm，跳过构建验收')
    return 0
  }

  const cases = onlyCases.length > 0 ? CASES.filter((item) => onlyCases.includes(item.name)) : CASES
  if (cases.length === 0) {
    console.log(`✘ 未匹配到组合：${onlyCases.join(', ')}`)
    return 1
  }

  let pass = 0
  let fail = 0

  for (const spec of cases) {
    console.log(`\n--- ${spec.name}：${spec.note} ---`)
    const targetDir = await generateProject(spec)
    console.log('✔ 生成完成')

    try {
      const installOutput = run(
        `pnpm install --ignore-scripts --store-dir "${pnpmStoreDir}"`,
        targetDir,
      )
      console.log(`✔ 依赖安装完成（${tail(installOutput, 3).split('\n').pop()}）`)
    } catch (error) {
      fail++
      console.log(`✘ 依赖安装失败\n${tail(error.stdout || error.message)}`)
      continue
    }

    try {
      const buildOutput = run('pnpm build', targetDir)
      const summary = buildOutput.match(/✓ built in [^\n]+/)?.[0] || '构建完成'
      console.log(`✔ 构建通过（${summary}）`)
      pass++
    } catch (error) {
      fail++
      console.log(`✘ 构建失败\n${tail((error.stdout || '') + (error.stderr || ''))}`)
    }
  }

  if (!keepArtifacts) {
    fs.removeSync(outRoot)
  } else {
    console.log(`\n生成目录保留在：${outRoot}`)
  }

  console.log(`\n构建验收：${pass} 通过 / ${fail} 失败`)
  return fail > 0 ? 1 : 0
}

process.exit(await main())
