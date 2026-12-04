import { checkbox, input, select } from '@inquirer/prompts'
import chalk from 'chalk'
import fs from 'fs-extra'
import { pastel } from 'gradient-string'
import ora from 'ora'
import path from 'path'
import { fileURLToPath } from 'url'
import { getCliInfo, getPackageVersion, isWorkspaceProtocol } from '../../utils/packageHelpers.js'
import { generateAgentsMd, installSkillDoc } from '../../utils/agentDocs.js'
import { rewriteAntdvImportsForAntdvNext } from '../../utils/antdvNextAdapter.js'
import {
  formatBrowserBaseline,
  injectBrowserSupport,
  resolveBrowserBaseline,
} from '../../utils/browserSupport.js'
import { initGitRepository } from '../../utils/git.js'
import {
  assertNoFeatureMarkers,
  createFeatureContext,
  hasFeatureMarker,
  renderFeatureMarkers,
} from '../../utils/templateMarkers.js'
import { sortScripts } from '../../utils/packageScripts.js'
import { runProInitAiForMonorepo } from '../../utils/proInitAi.js'
import { monorepoLinterHandler } from '../create-features/linter/monorepo-handler.js'
import { featureHandler as axiosFeatureHandler } from '../create-features/axios/index.js'
import { featureHandler as jsxFeatureHandler } from '../create-features/jsx/index.js'
import { featureHandler as lessFeatureHandler } from '../create-features/less/index.js'
import { featureHandler as piniaFeatureHandler } from '../create-features/pinia/index.js'
import { featureHandler as sassFeatureHandler } from '../create-features/sass/index.js'
import { featureHandler as tailwindcssFeatureHandler } from '../create-features/tailwindcss/index.js'
import { featureHandler as themeFeatureHandler } from '../create-features/theme/index.js'
import { featureHandler as i18nFeatureHandler } from '../create-features/vue-i18n/index.js'
import { featureHandler as vueRouterFeatureHandler } from '../create-features/vue-router/index.js'
import { getComponentHandler, getUILibraryHandler, loadUILibraries } from '../create-ui/index.js'
import {
  featureHandler as proComponentsFeatureHandler,
  getProPackageInfo,
} from '../create-features/pro-components/index.js'

// 子项目定义（name 对应 template/apps/ 下的目录名）
const APP_CONFIGS = [
  { name: 'pc', label: '🖥  apps/pc  (PC 端)' },
  { name: 'h5', label: '📱 apps/h5  (H5 移动端)' },
]

const globalThemes = {
  inputTheme: { prefix: chalk.green('◆') },
  selectTheme: { prefix: chalk.green('◆') },
  checkboxTheme: {
    prefix: chalk.green('◆'),
    icon: { unchecked: '  ◻', checked: `  ${chalk.greenBright('◼')}`, cursor: '▶' },
  },
}

// ──────────────────────────────────────────────
// 交互历史渲染
// ──────────────────────────────────────────────
function renderHistory(history) {
  console.clear()
  console.log(chalk.green('┌ ') + pastel('Create Monorepo - Monorepo 项目创建工具'))
  console.log(chalk.green('│'))
  for (const item of history) {
    console.log(`${chalk.green('◇')} ${chalk.green(item.label)}`)
    console.log(`${chalk.green('│')}  ${chalk.blueBright(item.value || 'None')}`)
    console.log(chalk.green('│'))
  }
}

// ──────────────────────────────────────────────
// 子项目 package.json 初始化（动态版本）
// ──────────────────────────────────────────────
const APP_SCRIPTS_BY_LINTER = {
  oxc: {
    lint: 'pnpm -w lint',
    'lint:style': 'pnpm -w lint:style',
    // format=检查、format:fix=写入，与单应用模板语义一致
    format: 'pnpm -w format',
    'format:fix': 'pnpm -w format:fix',
  },
  eslint: {
    lint: 'pnpm sync:types && eslint .',
    'lint:style': 'stylelint "**/*.{css,scss,less,vue}"',
    format: 'prettier --check .',
    'format:fix': 'prettier --write .',
  },
}

/**
 * 按依赖对象中已有的 semver range 查询范围内最新版本（与 create-app 的 updateAllDeps 同策略）
 * 保留模板声明的前缀符号（^/~），查询并锁定版本范围内的最新版本
 * @param {Record<string, string>} deps - 依赖对象
 */
async function updateDepsWithinRange(deps) {
  for (const [name, versionRange] of Object.entries(deps)) {
    // workspace 协议指向本地包，不能查询 npm 或拼接 ^ 前缀
    if (isWorkspaceProtocol(versionRange)) continue
    const prefix = versionRange.match(/^([\^~>=<\s]+)/)?.[1] || ''
    const latest = await getPackageVersion(name, versionRange)
    deps[name] = `${prefix}${latest}`
  }
}

async function initAppPackageJson(appDir, appName, projectName, linter) {
  const packageJsonPath = path.join(appDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.name = `@${projectName}/${appName}`

  // shared 包名随项目名，与根/apps 的 @projectName/* 命名体系保持一致
  const sharedDep = packageJson.dependencies?.['@monorepo/shared']
  if (sharedDep) {
    delete packageJson.dependencies['@monorepo/shared']
    packageJson.dependencies[`@${projectName}/shared`] = sharedDep
  }

  // 按模板已有的 semver range 动态查询并更新到范围内最新版本
  await updateDepsWithinRange(packageJson.dependencies || {})
  await updateDepsWithinRange(packageJson.devDependencies || {})

  // 保证子项目脚本与根目录 linter 选择一致
  const appScripts = APP_SCRIPTS_BY_LINTER[linter]
  if (appScripts) {
    packageJson.scripts = {
      ...(packageJson.scripts || {}),
      ...appScripts,
    }
  }
  packageJson.scripts = sortScripts(packageJson.scripts)

  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

// ──────────────────────────────────────────────
// 根目录 package.json 初始化
// ──────────────────────────────────────────────
function initRootPackageJson(rootDir, projectName) {
  const packageJsonPath = path.join(rootDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.name = projectName
  packageJson.version = '0.0.0'
  // 清空 linter 相关依赖（由 monorepoLinterHandler 动态注入）
  packageJson.devDependencies = {
    '@commitlint/cli': `^${packageJson.devDependencies?.['@commitlint/cli']?.replace('^', '') || '20.1.0'}`,
    '@commitlint/config-conventional': `^${packageJson.devDependencies?.['@commitlint/config-conventional']?.replace('^', '') || '20.0.0'}`,
    husky: `^${packageJson.devDependencies?.['husky']?.replace('^', '') || '9.1.7'}`,
    // 根目录 scripts/sync-dts.mjs 需要 vite（lint/build 前生成自动导入文件）
    vite: `^${packageJson.devDependencies?.vite?.replace('^', '') || '8.3.8'}`,
  }
  // 清空 lint-staged（由 monorepoLinterHandler 动态注入）
  delete packageJson['lint-staged']
  // 清空 scripts（由 monorepoLinterHandler 动态注入）
  packageJson.scripts = {
    prepare: 'pnpm format:install && husky',
    'format:install': 'node scripts/format-on-install.mjs',
    'sync:types': 'node scripts/sync-dts.mjs',
    // node 内置 rmSync，替代 POSIX rm -rf 保证 Windows 兼容
    clean:
      "node -e \"require('fs').rmSync('node_modules', { recursive: true, force: true })\" && pnpm -r exec node -e \"require('fs').rmSync('node_modules', { recursive: true, force: true })\"",
  }
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

/**
 * 生成精简的 Monorepo README.md（结构、开发命令与文档入口）
 * @param {string} rootDir - 根目录
 * @param {object} answers - 用户选择的配置
 */
export function generateMonorepoReadme(rootDir, answers) {
  const { projectName, appUISelections = {} } = answers
  const cliInfo = getCliInfo()
  const appNames =
    Object.keys(appUISelections).length > 0 ? Object.keys(appUISelections) : ['pc', 'h5']

  const appDirs = appNames
    .map((app, index) => `│   ${index === appNames.length - 1 ? '└──' : '├──'} ${app}/`)
    .join('\n')
  const devCommands = appNames.map((app) => `pnpm --filter @${projectName}/${app} dev`).join('\n')
  const buildCommands = appNames
    .map((app) => `pnpm --filter @${projectName}/${app} build`)
    .join('\n')

  const content = `# ${projectName}

> 本项目由 [${cliInfo.name}](https://www.npmjs.com/package/${cliInfo.name}) \`v${cliInfo.version}\` 初始化创建。

基于 pnpm workspace 的 Monorepo 项目。

## 项目结构

\`\`\`text
.
├── apps/
${appDirs}
├── shared/           # 跨应用共享代码
├── pnpm-workspace.yaml
└── package.json
\`\`\`

## 开发

\`\`\`bash
pnpm install

# 启动子应用
${devCommands}

# 构建子应用
${buildCommands}

# 全仓代码检查
pnpm -w lint
\`\`\`

## 文档

- 项目结构、应用边界、编码规范与协作约束：见 [\`AGENTS.md\`](./AGENTS.md)
- 功能 API 与行为边界：见源码 JSDoc；启用 AI skills 时另见各子应用的 \`apps/<app>/.agents/skills/\`
`

  fs.writeFileSync(path.join(rootDir, 'README.md'), content)
}

// ──────────────────────────────────────────────
// 特性应用（单个子项目）
// ──────────────────────────────────────────────
async function applyAppFeatures(appDir, appName, { selectedFeatures, selectedStyleTools, linter }) {
  const useVueRouter = selectedFeatures.includes('vueRouter')

  // axios 必须先于 pinia 执行：
  // axios 取消安装时会删除 src/api，pinia 需在删除后检测 hasUserApi 才能正确注入 fallback import
  await axiosFeatureHandler(selectedFeatures.includes('axios'), appDir)

  // 1. vue-router（含 unplugin-vue-router）
  await vueRouterFeatureHandler(useVueRouter, appDir, { useUnpluginRouter: true, linter })

  // 未使用 vue-router 时，清理 views 目录与 App.vue（definePage 宏依赖路由插件支撑）
  if (!useVueRouter) {
    const viewsDir = path.join(appDir, 'src/views')
    const appVuePath = path.join(appDir, 'src/App.vue')
    if (fs.existsSync(viewsDir)) {
      fs.removeSync(viewsDir)
    }
    if (fs.existsSync(appVuePath) && !hasFeatureMarker(appVuePath)) {
      fs.writeFileSync(appVuePath, '<template>\n  <h1>Hello World</h1>\n</template>\n')
    }
  }

  // 2. pinia（依赖 vue-router）
  await piniaFeatureHandler(selectedFeatures.includes('pinia'), appDir, { useVueRouter, linter })

  // 3. i18n
  await i18nFeatureHandler(selectedFeatures.includes('i18n'), appDir, { linter })

  // 4. theme
  await themeFeatureHandler(selectedFeatures.includes('theme'), appDir, { linter })

  // 5. jsx
  await jsxFeatureHandler(selectedFeatures.includes('jsx'), appDir, { linter })

  // 6. 样式工具
  await tailwindcssFeatureHandler(selectedStyleTools.includes('tailwindcss'), appDir, { linter })
  await lessFeatureHandler(selectedStyleTools.includes('less'), appDir)
  await sassFeatureHandler(selectedStyleTools.includes('sass'), appDir)
}

// ──────────────────────────────────────────────
// 交互式提问主流程
// ──────────────────────────────────────────────
async function promptMonorepoConfig() {
  const history = []
  const uiLibraries = await loadUILibraries()

  // ── Step 1：项目名称 ──
  renderHistory(history)
  const projectName = await input({
    message: `${chalk.green('项目名称：')}${chalk.green('请输入 Monorepo 项目名称（tab 键填充默认值）')}\n${chalk.green('│')}`,
    default: 'my-monorepo',
    validate: (value) => {
      if (!value.trim()) return '项目名称不能为空'
      if (!/^[a-zA-Z0-9_-]+$/.test(value)) return '项目名称只能包含字母、数字、下划线和连字符'
      if (fs.existsSync(path.join(process.cwd(), value))) return '项目目录已存在，请换个名称'
      return true
    },
    theme: globalThemes.inputTheme,
  }).catch(exitOnCancel)
  history.push({ label: '项目名称', value: projectName })

  // ── Step 2：Linter 方案 ──
  renderHistory(history)
  const linter = await select({
    message: `${chalk.green('代码规范：')}${chalk.green('选择 Linter 方案（作用于根目录，子项目继承）')}\n${chalk.green('│')}`,
    choices: [
      { name: 'Oxlint + Oxfmt（极速体验）', value: 'oxc', description: '基于 Rust 的高性能方案' },
      { name: 'ESLint + Prettier（稳定版）', value: 'eslint', description: '经典 JS 生态方案' },
    ],
    default: 'oxc',
    theme: globalThemes.selectTheme,
  }).catch(exitOnCancel)
  history.push({
    label: '代码规范',
    value: linter === 'oxc' ? 'Oxlint + Oxfmt' : 'ESLint + Prettier',
  })

  // ── Step 3：全局基础功能 ──
  renderHistory(history)
  const globalFeatures = await checkbox({
    message: `${chalk.green('基础功能：')}${chalk.green('选择全局基础功能（对所有子项目生效）')}`,
    choices: [
      {
        name: 'Vue Router',
        value: 'vueRouter',
        checked: true,
        description: '页面路由管理，含 unplugin-vue-router',
      },
      { name: 'Pinia', value: 'pinia', checked: true, description: '现代化 Vue 状态管理库' },
      { name: 'Axios 请求封装', value: 'axios', checked: true, description: 'HTTP 请求封装' },
      { name: '国际化 (i18n)', value: 'i18n', checked: false, description: '完整多语言支持' },
      {
        name: '主题切换 (Theme)',
        value: 'theme',
        checked: false,
        description: 'dark / light / system 主题',
      },
      { name: 'JSX 支持', value: 'jsx', checked: false, description: '支持 JSX / TSX 语法' },
    ],
    theme: globalThemes.checkboxTheme,
  }).catch(exitOnCancel)
  history.push({
    label: '基础功能',
    value: globalFeatures.length ? globalFeatures.join('、') : 'None',
  })

  // ── Step 4：全局样式工具 ──
  renderHistory(history)
  const globalStyleTools = await checkbox({
    message: `${chalk.green('样式工具：')}${chalk.green('选择样式工具（对所有子项目生效）')}`,
    choices: [
      {
        name: 'Tailwind CSS',
        value: 'tailwindcss',
        checked: true,
        description: '原子化 CSS 框架；要求 Chrome 111+ / Safari 16.4+ / Firefox 128+',
      },
      { name: 'Less', value: 'less', checked: false, description: 'CSS 预处理器' },
      { name: 'Sass (SCSS)', value: 'sass', checked: false, description: 'CSS 预处理器' },
    ],
    // Less 与 Sass 的 stylelint 预设互相冲突，不允许同时选择
    validate: (selected) =>
      selected.includes('less') && selected.includes('sass')
        ? 'Less 与 Sass 的 stylelint 预设互相冲突，只能二选一'
        : true,
    theme: globalThemes.checkboxTheme,
  }).catch(exitOnCancel)
  history.push({
    label: '样式工具',
    value: globalStyleTools.length ? globalStyleTools.join('、') : 'None',
  })

  // ── Step 5：每个子项目选 UI 库 + Pro 高级组件 ──
  const appUISelections = {}
  const appProSelections = {}
  for (const app of APP_CONFIGS) {
    renderHistory(history)
    const uiChoices = [
      { name: '不使用 UI 库', value: 'none', description: '跳过 UI 组件库集成' },
      ...uiLibraries.map((lib) => ({
        name: lib.name,
        value: lib.value,
        description: lib.description,
      })),
    ]
    const defaultUIByApp = {
      pc: 'antdv-next',
      h5: 'antdv-next-mobile',
    }
    const desiredDefault = defaultUIByApp[app.name] || 'none'
    const defaultUI = uiChoices.some((c) => c.value === desiredDefault) ? desiredDefault : 'none'
    const selectedUI = await select({
      message: `${chalk.green(`${app.label} UI 库：`)}${chalk.green('选择该子项目使用的 UI 组件库')}\n${chalk.green('│')}`,
      choices: uiChoices,
      default: defaultUI,
      theme: globalThemes.selectTheme,
    }).catch(exitOnCancel)

    appUISelections[app.name] = selectedUI
    history.push({
      label: `${app.label} UI 库`,
      value:
        selectedUI === 'none'
          ? '不使用'
          : (uiChoices.find((c) => c.value === selectedUI)?.name ?? selectedUI),
    })

    // 跟随 UI 库询问是否安装对应 Pro 高级组件
    const proInfo = selectedUI === 'none' ? null : getProPackageInfo(selectedUI)
    let usePro = false
    if (proInfo) {
      renderHistory(history)
      const proChoice = await select({
        message: `${chalk.green(`${app.label} Pro 高级组件：`)}${chalk.green(`是否安装 ${proInfo.package}？`)}
${chalk.green('│')}`,
        choices: [
          { name: '集成（推荐）', value: 'yes', description: '安装对应 ProForm / ProTable' },
          { name: '不集成', value: 'no' },
        ],
        default: 'yes',
        theme: globalThemes.selectTheme,
      }).catch(exitOnCancel)
      usePro = proChoice === 'yes'
      history.push({
        label: `${app.label} Pro 组件`,
        value: usePro ? proInfo.package : '不集成',
      })
    }
    appProSelections[app.name] = usePro
  }

  // 最终确认渲染
  renderHistory(history)
  for (const app of APP_CONFIGS) {
    const { baseline, reasons } = resolveBrowserBaseline({
      features: globalFeatures,
      styleTools: globalStyleTools,
      uiLibrary: appUISelections[app.name],
    })
    console.log(
      `${chalk.green('│')}  ${app.label} 浏览器基线- ${chalk.blueBright(formatBrowserBaseline(baseline))}`,
    )
    if (reasons.length) {
      console.log(`${chalk.green('│')}  基线来源- ${chalk.blueBright(reasons.join('、'))}`)
    }
  }
  console.log(chalk.green('└'), chalk.green('Done!'))

  return {
    projectName,
    linter,
    globalFeatures,
    globalStyleTools,
    appUISelections,
    appProSelections,
  }
}

function exitOnCancel(error) {
  console.log(chalk.green('│'))
  if (error.message?.includes('User force closed')) {
    console.log(`${chalk.green('└')} ${chalk.red('✖ 操作取消')}`)
  } else {
    console.log(`${chalk.green('└')} ${chalk.red(error.message)}`)
  }
  process.exit(1)
}

// ──────────────────────────────────────────────
// 项目结构创建
// ──────────────────────────────────────────────
export async function createProjectStructure(answers) {
  const {
    projectName,
    linter,
    globalFeatures,
    globalStyleTools,
    appUISelections,
    appProSelections = {},
  } = answers
  const rootDir = path.join(process.cwd(), projectName)
  const spinner = ora('正在创建 Monorepo 项目结构...').start()

  try {
    if (fs.existsSync(rootDir)) {
      throw new Error(`目录 ${projectName} 已存在！`)
    }

    // ── 1. 复制模板 ──
    fs.mkdirSync(rootDir)

    try {
      const currentDir = path.dirname(fileURLToPath(import.meta.url))
      const templateDir = path.join(currentDir, 'template')
      fs.copySync(templateDir, rootDir)

      // 替换各子应用 index.html 标题
      for (const app of APP_CONFIGS) {
        const appIndexPath = path.join(rootDir, 'apps', app.name, 'index.html')
        if (fs.existsSync(appIndexPath)) {
          const indexHtml = fs.readFileSync(appIndexPath, 'utf-8')
          fs.writeFileSync(
            appIndexPath,
            indexHtml.replace(
              /<title>[\s\S]*?<\/title>/,
              `<title>@${projectName}/${app.name}</title>`,
            ),
          )
        }
        const { baseline } = resolveBrowserBaseline({
          features: globalFeatures,
          styleTools: globalStyleTools,
          uiLibrary: appUISelections[app.name],
        })
        injectBrowserSupport(appIndexPath, baseline)
      }

      // shared 包名随项目名（apps 的依赖引用在 initAppPackageJson 中同步替换）
      const sharedPackageJsonPath = path.join(rootDir, 'shared/package.json')
      if (fs.existsSync(sharedPackageJsonPath)) {
        const sharedPackageJson = fs.readJsonSync(sharedPackageJsonPath)
        sharedPackageJson.name = `@${projectName}/shared`
        fs.writeJsonSync(sharedPackageJsonPath, sharedPackageJson, { spaces: 2 })
      }

      // gitignore 重命名
      const gitignorePath = path.join(rootDir, 'gitignore')
      if (fs.existsSync(gitignorePath)) {
        fs.renameSync(gitignorePath, path.join(rootDir, '.gitignore'))
      }

      // ── 2. 初始化根 package.json ──
      initRootPackageJson(rootDir, projectName)

      // ── 3. 初始化各子项目 package.json ──
      spinner.text = '正在初始化子项目...'
      for (const app of APP_CONFIGS) {
        const appDir = path.join(rootDir, 'apps', app.name)
        await initAppPackageJson(appDir, app.name, projectName, linter)
      }

      // ── 4. Linter（根目录配置 + 子项目继承链）──
      spinner.text = '正在配置 Linter...'
      await monorepoLinterHandler(true, rootDir, {
        linter,
        appNames: APP_CONFIGS.map((a) => a.name),
        styleTools: globalStyleTools,
      })

      // ── 4.1 清理与所选项冲突的模板残留 linter 配置 ──
      // eslint 模式：linter handler 拷入的 eslint.config.ts（含 auto-imports globals）
      // 会被模板自带的 eslint.config.js 遮蔽成死配置，必须移除 .js
      // oxc 模式：清理模板残留的 ESLint/Prettier 配置
      if (linter === 'eslint') {
        const staleFiles = ['eslint.config.js']
        for (const file of staleFiles) {
          const filePath = path.join(rootDir, file)
          if (fs.existsSync(filePath)) {
            fs.removeSync(filePath)
          }
        }
      } else if (linter === 'oxc') {
        const staleFiles = ['eslint.config.js', 'prettier.config.js', '.prettierignore']
        for (const file of staleFiles) {
          const filePath = path.join(rootDir, file)
          if (fs.existsSync(filePath)) {
            fs.removeSync(filePath)
          }
        }
      }

      // ── 5. 为每个子项目集成特性 ──
      const layoutAppNames = []
      for (const app of APP_CONFIGS) {
        const appDir = path.join(rootDir, 'apps', app.name)
        spinner.text = `正在为 apps/${app.name} 集成功能...`
        await applyAppFeatures(appDir, app.name, {
          selectedFeatures: globalFeatures,
          selectedStyleTools: globalStyleTools,
          linter,
        })

        // ── 5.1 App 条件块在 UI/Layout/Pro 之前求值 ──
        const selectedUI = appUISelections[app.name]
        renderFeatureMarkers(
          path.join(appDir, 'src/App.vue'),
          createFeatureContext({
            features: globalFeatures,
            styleTools: globalStyleTools,
            ui: selectedUI,
            linter,
            pro: appProSelections[app.name],
          }),
        )

        // ── 6. 为每个子项目安装 UI 库 ──
        if (selectedUI && selectedUI !== 'none') {
          spinner.text = `正在为 apps/${app.name} 集成 ${selectedUI}...`
          const uiHandler = await getUILibraryHandler(selectedUI)
          if (uiHandler) {
            await uiHandler(true, appDir)
          }

          // ── 6.1 安装 Layout 组件（对齐 create-app 流程，theme/i18n 由 Layout 安装器自动回连）──
          // antdv-next 无独立组件模板，复用 ant-design-vue 的（API 兼容），并改写包引用
          if (globalFeatures.includes('vueRouter')) {
            const layoutLib = selectedUI === 'antdv-next' ? 'ant-design-vue' : selectedUI
            const layoutHandler = await getComponentHandler(layoutLib, 'layout')
            if (layoutHandler) {
              await layoutHandler(appDir)
              layoutAppNames.push(app.name)
              if (selectedUI === 'antdv-next') {
                rewriteAntdvImportsForAntdvNext(path.join(appDir, 'src'))
              }
            }
          }

          // ── 6.2 Pro 高级组件（按子应用 UI 库安装）──
          if (appProSelections[app.name]) {
            spinner.text = `正在为 apps/${app.name} 安装 Pro 高级组件...`
            await proComponentsFeatureHandler(true, appDir, {
              uiLibrary: selectedUI,
            })
          }
        }
      }

      // ── 6.3 处理 main.ts 条件块并校验无残留标记 ──
      for (const app of APP_CONFIGS) {
        const appDir = path.join(rootDir, 'apps', app.name)
        const featureContext = createFeatureContext({
          features: globalFeatures,
          styleTools: globalStyleTools,
          ui: appUISelections[app.name],
          linter,
          pro: appProSelections[app.name],
        })
        renderFeatureMarkers(path.join(appDir, 'src/main.ts'), featureContext)
        renderFeatureMarkers(path.join(appDir, 'src/App.vue'), featureContext)
        renderFeatureMarkers(path.join(appDir, 'vite.config.ts'), featureContext)
        renderFeatureMarkers(path.join(appDir, 'index.html'), featureContext)
        renderFeatureMarkers(path.join(appDir, 'src/assets/styles/main.css'), featureContext)
        assertNoFeatureMarkers(path.join(appDir, 'src/main.ts'))
        assertNoFeatureMarkers(path.join(appDir, 'src/App.vue'))
        assertNoFeatureMarkers(path.join(appDir, 'vite.config.ts'))
        assertNoFeatureMarkers(path.join(appDir, 'index.html'))
        assertNoFeatureMarkers(path.join(appDir, 'src/assets/styles/main.css'))
        assertNoFeatureMarkers(path.join(appDir, 'src/components/Layout/Header.vue'))
        assertNoFeatureMarkers(path.join(appDir, 'src/components/Layout/index.vue'))
      }

      // ── 7. Husky 权限与 git 初始化 ──
      const huskyDir = path.join(rootDir, '.husky')
      if (fs.existsSync(huskyDir)) {
        fs.readdirSync(huskyDir).forEach((file) => {
          const hookPath = path.join(huskyDir, file)
          if (fs.statSync(hookPath).isFile()) {
            fs.chmodSync(hookPath, 0o755)
          }
        })
      }
      // ── 8. 根 AGENTS.md（AI 工具的结构化总览 + skills 索引，注明各功能归属的子应用）──
      const featureSkillMap = {
        vueRouter: 'vue-router',
        axios: 'axios',
        pinia: 'pinia',
        i18n: 'vue-i18n',
        theme: 'theme',
      }
      // 全局功能对所有子 app 生效，handler 已按 appDir 各自落 skill；
      // 索引表按"实际选中的功能"渲染（featureSkillMap 的 key 全集用于生成器内过滤）
      const selectedFeatureSkills = Object.entries(featureSkillMap)
        .filter(([featureKey]) => globalFeatures.includes(featureKey))
        .map(([, skillKey]) => skillKey)
      const layoutApps = APP_CONFIGS.filter((app) => layoutAppNames.includes(app.name))
      if (selectedFeatureSkills.length > 0 || layoutApps.length > 0) {
        // 各 app 的 skill 文件统一落位（feature 与 ui-layout）
        for (const app of APP_CONFIGS) {
          const appDir = path.join(rootDir, 'apps', app.name)
          for (const skill of selectedFeatureSkills) {
            installSkillDoc(appDir, skill)
          }
        }
        for (const app of layoutApps) {
          installSkillDoc(path.join(rootDir, 'apps', app.name), 'ui-layout')
        }
      }

      generateAgentsMd(rootDir, {
        projectName,
        // ui-layout 仅按实际安装了 UI 库的 app 归属，其余为全局功能
        features: [
          ...selectedFeatureSkills,
          ...(layoutApps.length > 0
            ? [{ key: 'ui-layout', apps: layoutApps.map((a) => a.name) }]
            : []),
        ],
        cliInfo: getCliInfo(),
        apps: APP_CONFIGS.map((app) => ({
          name: app.name,
          dir: `apps/${app.name}`,
          ui: appUISelections[app.name] === 'none' ? undefined : appUISelections[app.name],
        })),
        linter,
        styleTools: globalStyleTools,
        jsx: globalFeatures.includes('jsx'),
        pro: Object.values(appProSelections).some(Boolean),
      })

      generateMonorepoReadme(rootDir, answers)
    } catch (error) {
      // 异常中断时回滚并清理目标目录
      fs.removeSync(rootDir)
      throw error
    }

    const gitInitialized = initGitRepository(rootDir)
    spinner.succeed(
      gitInitialized
        ? 'Monorepo 项目结构已创建（已初始化 Git 仓库）\n'
        : 'Monorepo 项目结构已创建（Git 初始化失败，请手动检查）\n',
    )
    runProInitAiForMonorepo(rootDir)
  } catch (error) {
    spinner.fail('创建项目结构失败')
    throw error
  }
}

// ──────────────────────────────────────────────
// 入口
// ──────────────────────────────────────────────
export default async () => {
  console.clear()
  console.log(chalk.green('┌ ') + chalk.blue('🛠️  创建 Monorepo 项目'))
  console.log(chalk.green('│'))
  console.log(
    chalk.green('◇') + '  基于 pnpm workspace 的 Monorepo，包含 apps/pc + apps/h5 + shared',
  )
  console.log(chalk.green('│'))

  try {
    const answers = await promptMonorepoConfig()
    await createProjectStructure(answers)

    console.log(chalk.green('✅ Monorepo 项目配置完成！\n'))
    console.log(chalk.yellow('📦 请执行以下命令安装依赖：\n'))
    console.log(chalk.whiteBright(`   cd ${answers.projectName} && pnpm install\n`))
  } catch (error) {
    console.error(chalk.red('❌ 创建失败:'), error.message)
    process.exit(1)
  }
}
