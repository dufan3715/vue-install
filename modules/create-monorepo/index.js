import { checkbox, input, select } from '@inquirer/prompts'
import chalk from 'chalk'
import { execSync } from 'child_process'
import fs from 'fs-extra'
import { pastel } from 'gradient-string'
import ora from 'ora'
import path from 'path'
import { fileURLToPath } from 'url'
import { getCliInfo, getPackageVersion } from '../../utils/packageHelpers.js'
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
import { getUILibraryHandler, loadUILibraries } from '../create-ui/index.js'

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
    // 保持与模板一致的「format=写入」语义
    format: 'pnpm -w format:fix',
  },
  eslint: {
    lint: 'eslint .',
    'lint:style': 'stylelint "**/*.{css,scss,less,vue}"',
    format: 'prettier --write .',
  },
}

async function initAppPackageJson(appDir, appName, projectName, linter) {
  const packageJsonPath = path.join(appDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.name = `@${projectName}/${appName}`

  // 动态更新基础依赖版本
  const deps = packageJson.dependencies || {}
  const devDeps = packageJson.devDependencies || {}

  deps['vue'] = `^${await getPackageVersion('vue', '3.5.24')}`
  deps['lodash-es'] = `^${await getPackageVersion('lodash-es', '4.17.22')}`

  devDeps['@types/lodash-es'] = `^${await getPackageVersion('@types/lodash-es', '4.17.12')}`
  devDeps['@types/node'] = `^${await getPackageVersion('@types/node', '24.10.0')}`
  devDeps['@vitejs/plugin-vue'] = `^${await getPackageVersion('@vitejs/plugin-vue', '6.0.1')}`
  devDeps['@vue/tsconfig'] = `^${await getPackageVersion('@vue/tsconfig', '0.8.1')}`
  devDeps['html-auto-reload'] = `^${await getPackageVersion('html-auto-reload', '0.1.4')}`
  devDeps['typescript'] = `~${await getPackageVersion('typescript', '5.9.3')}`
  devDeps['unplugin-auto-import'] = `^${await getPackageVersion('unplugin-auto-import', '20.2.0')}`
  devDeps['unplugin-vue-components'] =
    `^${await getPackageVersion('unplugin-vue-components', '30.0.0')}`
  devDeps['vite'] = `^${await getPackageVersion('vite', '7.2.4')}`
  devDeps['vite-plugin-vue-devtools'] =
    `^${await getPackageVersion('vite-plugin-vue-devtools', '8.0.3')}`
  devDeps['vue-tsc'] = `^${await getPackageVersion('vue-tsc', '3.1.3')}`

  // 保证子项目脚本与根目录 linter 选择一致
  const appScripts = APP_SCRIPTS_BY_LINTER[linter]
  if (appScripts) {
    packageJson.scripts = {
      ...(packageJson.scripts || {}),
      ...appScripts,
    }
  }

  packageJson.dependencies = deps
  packageJson.devDependencies = devDeps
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
  }
  // 清空 lint-staged（由 monorepoLinterHandler 动态注入）
  delete packageJson['lint-staged']
  // 清空 scripts（由 monorepoLinterHandler 动态注入）
  packageJson.scripts = {
    prepare: 'husky',
    clean: 'rm -rf node_modules **/*/node_modules',
  }
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

/**
 * 生成包含脚手架版本号与 Monorepo 配置信息的 README.md
 * @param {string} rootDir - 根目录
 * @param {object} answers - 用户选择的配置
 */
function generateMonorepoReadme(rootDir, answers) {
  const cliInfo = getCliInfo()
  const {
    projectName,
    linter = 'oxc',
    globalFeatures = [],
    globalStyleTools = [],
    appUISelections = {},
  } = answers

  const linterName = linter === 'oxc' ? 'Oxlint + Oxfmt (极速模式)' : 'ESLint + Prettier'

  const featureMap = {
    vueRouter: 'Vue Router',
    pinia: 'Pinia',
    axios: 'Axios',
    i18n: 'Vue I18n',
    theme: 'Theme',
    jsx: 'JSX / TSX',
  }

  const styleMap = {
    tailwindcss: 'Tailwind CSS v4',
    less: 'Less',
    sass: 'Sass',
  }

  const selectedFeatureNames = globalFeatures.map((f) => featureMap[f] || f)
  const selectedStyleNames = globalStyleTools.map((s) => styleMap[s] || s)

  const uiSummary = Object.entries(appUISelections)
    .map(([appName, ui]) => `apps/${appName}: ${ui === 'none' ? '不使用' : ui}`)
    .join(', ')

  const content = `# ${projectName}

> 本项目由 [${cliInfo.name}](https://www.npmjs.com/package/${cliInfo.name}) \`v${cliInfo.version}\` 初始化创建。

基于 pnpm workspace 的 Monorepo 项目。

## 🛠️ 技术栈与功能集成

- **代码规范**：${linterName} + Stylelint + Husky + Lint-staged
${selectedFeatureNames.length > 0 ? `- **全局基础功能**：${selectedFeatureNames.join('、')}\n` : ''}${selectedStyleNames.length > 0 ? `- **样式工具**：${selectedStyleNames.join('、')}\n` : ''}- **子应用 UI 库**：${uiSummary}

## 📁 项目结构

\`\`\`
.
├── apps/
│   ├── pc/           # PC 端应用
│   └── h5/           # H5 移动端应用
├── shared/           # 共享代码（工具函数、组件、hooks）
├── package.json      # 根 package.json
├── pnpm-workspace.yaml
└── ...配置文件
\`\`\`

## 📦 开始使用

### 安装依赖

\`\`\`bash
pnpm install
\`\`\`

### 开发调试

\`\`\`bash
# 启动 PC 应用
pnpm --filter @${projectName}/pc dev

# 启动 H5 应用
pnpm --filter @${projectName}/h5 dev
\`\`\`

### 构建打包

\`\`\`bash
# 构建所有子应用
pnpm -r build
\`\`\`

### 代码检查

\`\`\`bash
# 检查整个 Monorepo 代码规范
pnpm lint
\`\`\`
`

  const readmePath = path.join(rootDir, 'README.md')
  fs.writeFileSync(readmePath, content)
}

// ──────────────────────────────────────────────
// 特性应用（单个子项目）
// ──────────────────────────────────────────────
async function applyAppFeatures(appDir, appName, { selectedFeatures, selectedStyleTools, linter }) {
  const useVueRouter = selectedFeatures.includes('vueRouter')

  // 1. vue-router（含 unplugin-vue-router）
  await vueRouterFeatureHandler(useVueRouter, appDir, { useUnpluginRouter: true, linter })

  // 2. pinia（依赖 vue-router）
  await piniaFeatureHandler(selectedFeatures.includes('pinia'), appDir, { useVueRouter, linter })

  // 3. axios
  await axiosFeatureHandler(selectedFeatures.includes('axios'), appDir)

  // 4. i18n
  await i18nFeatureHandler(selectedFeatures.includes('i18n'), appDir, { linter })

  // 5. theme
  await themeFeatureHandler(selectedFeatures.includes('theme'), appDir, { linter })

  // 6. jsx
  await jsxFeatureHandler(selectedFeatures.includes('jsx'), appDir, { linter })

  // 7. 样式工具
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
      { name: 'Tailwind CSS', value: 'tailwindcss', checked: true, description: '原子化 CSS 框架' },
      { name: 'Less', value: 'less', checked: false, description: 'CSS 预处理器' },
      { name: 'Sass (SCSS)', value: 'sass', checked: false, description: 'CSS 预处理器' },
    ],
    theme: globalThemes.checkboxTheme,
  }).catch(exitOnCancel)
  history.push({
    label: '样式工具',
    value: globalStyleTools.length ? globalStyleTools.join('、') : 'None',
  })

  // ── Step 5：每个子项目选 UI 库 ──
  const appUISelections = {}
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
      h5: 'vant',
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
  }

  // 最终确认渲染
  renderHistory(history)
  console.log(chalk.green('└'), chalk.green('Done!'))

  return { projectName, linter, globalFeatures, globalStyleTools, appUISelections }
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
async function createProjectStructure(answers) {
  const { projectName, linter, globalFeatures, globalStyleTools, appUISelections } = answers
  const rootDir = path.join(process.cwd(), projectName)
  const spinner = ora('正在创建 Monorepo 项目结构...').start()

  try {
    if (fs.existsSync(rootDir)) {
      throw new Error(`目录 ${projectName} 已存在！`)
    }

    // ── 1. 复制模板 ──
    fs.mkdirSync(rootDir)
    const currentDir = path.dirname(fileURLToPath(import.meta.url))
    const templateDir = path.join(currentDir, 'template')
    fs.copySync(templateDir, rootDir)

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

    // ── 4.1 Oxc 模式：清理模板残留的 ESLint/Prettier 配置 ──
    if (linter === 'oxc') {
      const staleFiles = ['eslint.config.js', 'prettier.config.js', '.prettierignore']
      for (const file of staleFiles) {
        const filePath = path.join(rootDir, file)
        if (fs.existsSync(filePath)) {
          fs.removeSync(filePath)
        }
      }
    }

    // ── 5. 为每个子项目集成特性 ──
    for (const app of APP_CONFIGS) {
      const appDir = path.join(rootDir, 'apps', app.name)
      spinner.text = `正在为 apps/${app.name} 集成功能...`
      await applyAppFeatures(appDir, app.name, {
        selectedFeatures: globalFeatures,
        selectedStyleTools: globalStyleTools,
        linter,
      })

      // ── 6. 为每个子项目安装 UI 库 ──
      const selectedUI = appUISelections[app.name]
      if (selectedUI && selectedUI !== 'none') {
        spinner.text = `正在为 apps/${app.name} 集成 ${selectedUI}...`
        const uiHandler = await getUILibraryHandler(selectedUI)
        if (uiHandler) {
          await uiHandler(true, appDir)
        }
      }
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
    try {
      execSync('git init', { cwd: rootDir, stdio: 'ignore' })
      execSync('git config core.hooksPath .husky', { cwd: rootDir, stdio: 'ignore' })
    } catch {
      // git 初始化失败不影响项目创建
    }

    generateMonorepoReadme(rootDir, answers)

    spinner.succeed('Monorepo 项目结构已创建\n')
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
