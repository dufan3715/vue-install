import { checkbox, input, select } from '@inquirer/prompts'
import chalk from 'chalk'
import fs from 'fs-extra'
import { pastel } from 'gradient-string'
import ora from 'ora'
import path from 'path'
import { fileURLToPath } from 'url'
import { getCliInfo, getPackageVersion } from '../../utils/packageHelpers.js'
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
import { runProInitAiForProject } from '../../utils/proInitAi.js'
import { featureHandler as axiosFeatureHandler } from '../create-features/axios/index.js'
import { featureHandler as lessFeatureHandler } from '../create-features/less/index.js'
import { featureHandler as piniaFeatureHandler } from '../create-features/pinia/index.js'
import { featureHandler as sassFeatureHandler } from '../create-features/sass/index.js'
import { featureHandler as tailwindcssFeatureHandler } from '../create-features/tailwindcss/index.js'
import { featureHandler as themeFeatureHandler } from '../create-features/theme/index.js'
import { featureHandler as i18nFeatureHandler } from '../create-features/vue-i18n/index.js'
import { featureHandler as vueRouterFeatureHandler } from '../create-features/vue-router/index.js'
import { getComponentHandler, getUILibraryHandler, loadUILibraries } from '../create-ui/index.js'
import { featureHandler as jsxFeatureHandler } from '../create-features/jsx/index.js'
import { featureHandler as linterFeatureHandler } from '../create-features/linter/index.js'
import {
  featureHandler as proComponentsFeatureHandler,
  getProPackageInfo,
} from '../create-features/pro-components/index.js'

const globalThemes = {
  prefix: chalk.green('◆'),
  checkboxTheme: {
    prefix: chalk.green('◆'),
    icon: { unchecked: '  ◻', checked: `  ${chalk.greenBright('◼')}`, cursor: '▶' },
  },
  inputTheme: {
    prefix: chalk.green('◆'),
  },
  selectTheme: {
    prefix: chalk.green('◆'),
  },
}

/**
 * 更新依赖对象中所有包到 semver 范围内的最新可用版本
 * @param {Record<string, string>} deps - 依赖对象（dependencies 或 devDependencies）
 */
async function updateAllDeps(deps) {
  const entries = Object.entries(deps)
  // 并行查询所有包在各自 semver 范围内的最新版本
  const results = await Promise.all(
    entries.map(async ([name, versionRange]) => {
      // 提取版本前缀（^ 或 ~），写回时保持一致
      const prefix = versionRange.match(/^([\^~>=<\s]+)/)?.[1] || ''
      // 传入完整的 versionRange（如 ^3.5.24），getPackageVersion 会按此范围查询
      const latestVersion = await getPackageVersion(name, versionRange)
      return [name, `${prefix}${latestVersion}`]
    }),
  )
  for (const [name, version] of results) {
    deps[name] = version
  }
}

async function initPackageJson(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.name = path.basename(targetDir)
  packageJson.version = '0.0.0'

  const dependencies = packageJson.dependencies || {}
  const devDependencies = packageJson.devDependencies || {}

  // 并行更新 dependencies 和 devDependencies 中的所有包
  await Promise.all([updateAllDeps(dependencies), updateAllDeps(devDependencies)])

  packageJson.dependencies = dependencies
  packageJson.devDependencies = devDependencies
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

/**
 * 生成精简的项目 README.md（开发命令与文档入口）
 * @param {string} projectName - 项目名称
 * @param {object} _answers - 用户选择的配置（保留参数以兼容既有调用）
 * @param {string} targetDir - 项目目标目录
 */
export function generateAppReadme(projectName, _answers, targetDir) {
  const cliInfo = getCliInfo()

  const content = `# ${projectName}

> 本项目由 [${cliInfo.name}](https://www.npmjs.com/package/${cliInfo.name}) \`v${cliInfo.version}\` 初始化创建。

## 开发

\`\`\`bash
pnpm install   # 安装依赖
pnpm dev       # 启动本地开发服务
pnpm build     # 类型检查 + 构建生产产物
pnpm lint      # 代码检查
\`\`\`

## 文档

- 项目结构、编码规范与协作约束：见 [\`AGENTS.md\`](./AGENTS.md)
- 功能 API 与行为边界：见源码 JSDoc；启用 AI skills 时另见 \`.agents/skills/\`
`

  fs.writeFileSync(path.join(targetDir, 'README.md'), content)
}

const createFeatureConfig = () => {
  const allFeatures = [
    {
      title: '项目名称',
      description: '请输入Vue项目的名称（tab键填充默认值）',
      type: 'input',
      field: 'projectName',
      defaultValue: 'qin-vue-project',
      condition: null,
      inputValidation: (value) => {
        if (!value.trim()) return '项目名称不能为空'
        if (!/^[a-zA-Z0-9_-]+$/.test(value)) return '项目名称只能包含字母、数字、下划线和连字符'
        if (fs.existsSync(path.join(process.cwd(), value))) return '项目目录已存在，请换个项目名称'
        return true
      },
      inputTheme: globalThemes.inputTheme,
    },
    {
      title: '代码规范和格式化',
      description: '选择代码检查和格式化工具链 (上下键切换，回车确认)',
      type: 'select',
      field: 'linter',
      choices: [
        {
          name: 'Oxlint + Oxfmt (极速体验)',
          value: 'oxc',
          description: '基于 Rust 的高性能 linter 和 formatter',
        },
        {
          name: 'ESLint + Prettier (稳定版)',
          value: 'eslint',
          description: '基于 ESLint 和 Prettier 的方案',
        },
      ],
      defaultValue: 'oxc',
      condition: null,
      selectTheme: globalThemes.selectTheme,
    },
    {
      title: '基础功能',
      description: '选择项目的基础功能 (↑/↓切换，空格选择，a全选，回车确认)',
      type: 'checkbox',
      field: 'baseFeatures',
      choices: [
        {
          name: 'Vue Router',
          value: 'vueRouter',
          description: '提供页面路由管理，支持嵌套路由和动态路由',
        },
        {
          name: 'Pinia',
          value: 'pinia',
          description: '现代化的Vue状态管理库，类型安全的store',
        },
        {
          name: '国际化 (i18n)',
          value: 'i18n',
          description: '完整的多语言支持，内置中英文模板',
        },
        {
          name: '主题切换 (Theme)',
          value: 'theme',
          description: '支持 dark/light/system 主题切换',
        },
        {
          name: 'Axios 请求封装',
          value: 'axios',
          description: 'HTTP 请求封装',
        },
        {
          name: 'JSX 支持',
          value: 'jsx',
          description: '支持 JSX 语法',
        },
      ],
      defaultChecked: ['vueRouter', 'pinia', 'axios', 'jsx'],
      condition: null,
      checkboxTheme: globalThemes.checkboxTheme,
    },

    {
      title: '样式工具',
      description: '选择CSS预处理器和样式框架 (↑/↓切换，空格选择，a全选，回车确认)',
      type: 'checkbox',
      field: 'styleTools',
      choices: [
        {
          name: 'Tailwind CSS',
          value: 'tailwindcss',
          description: '原子化CSS框架；要求 Chrome 111+ / Safari 16.4+ / Firefox 128+',
        },
        { name: 'Less', value: 'less', description: '动态样式语言，支持变量和嵌套' },
        { name: 'Sass (SCSS)', value: 'sass', description: '强大的CSS预处理器，提供高级特性' },
      ],
      defaultChecked: ['tailwindcss'],
      condition: null,
      // Less 与 Sass 的 stylelint 预设互相冲突，不允许同时选择
      validate: (selected) =>
        selected.includes('less') && selected.includes('sass')
          ? 'Less 与 Sass 的 stylelint 预设互相冲突，只能二选一'
          : true,
      checkboxTheme: globalThemes.checkboxTheme,
    },
    {
      title: 'UI组件库',
      description: '选择Vue UI组件库 (上下键切换，回车确认)',
      // 单选：多个 UI 库同时注入 resolver 会相互冲突，且 Layout 仅支持安装一个
      type: 'select',
      field: 'uiLibraries',
      choices: [], // 动态加载
      defaultValue: 'antdv-next',
      condition: null,
      selectTheme: globalThemes.selectTheme,
    },
    {
      title: 'Pro 高级组件',
      description: (state) => {
        const info = getProPackageInfo(state.uiLibraries)
        if (!info) return '当前 UI 库暂无对应的 Pro 高级组件'
        return `是否安装 ${info.package} 高级组件（${info.hasTable ? 'ProForm / ProTable' : 'ProForm'}）`
      },
      type: 'select',
      field: 'proComponents',
      choices: [
        {
          name: '集成（推荐）',
          value: 'yes',
          description: '安装对应 @qin-ui/*-pro，提供 Schema 驱动的表单/表格',
        },
        { name: '不集成', value: 'no', description: '跳过 Pro 高级组件' },
      ],
      defaultValue: 'yes',
      condition: (state) => Boolean(getProPackageInfo(state.uiLibraries)),
      selectTheme: globalThemes.selectTheme,
    },
  ]

  // 获取步骤配置（动态加载 UI 库选项）
  const getSteps = async () => {
    // 动态加载 UI 库列表
    const uiLibraries = await loadUILibraries()
    const uiStep = allFeatures.find((f) => f.field === 'uiLibraries')
    if (uiStep) {
      uiStep.choices = uiLibraries.map((lib) => ({
        name: lib.name,
        value: lib.value,
        description: lib.description,
      }))
    }
    return allFeatures
  }

  // 功能处理映射
  // 注意：遍历顺序即执行顺序，必须满足以下约束：
  // 1. linter 先于 vue-router 执行（vue-router 的 eslint 集成依赖 eslint.config.ts 已拷贝）
  // 2. axios 先于 pinia 执行（axios 取消安装时会删除 src/api，
  //    pinia 需在删除后检测 hasUserApi 才能正确注入 fallback import）
  const featureHandlers = {
    // vueRouter 和 unpluginVueRouter 合并处理
    vueRouter: null, // 占位，在 applyFeatures 中特殊处理

    linter: linterFeatureHandler,

    axios: axiosFeatureHandler,

    pinia: piniaFeatureHandler,

    i18n: i18nFeatureHandler,

    theme: themeFeatureHandler,

    jsx: jsxFeatureHandler,

    tailwindcss: tailwindcssFeatureHandler,

    less: lessFeatureHandler,

    sass: sassFeatureHandler,
  }

  const applyFeatures = async (answers, targetDir) => {
    const selectedFeatures = [...(answers.baseFeatures || []), ...(answers.styleTools || [])]

    const useVueRouter = selectedFeatures.includes('vueRouter')
    const linter = answers.linter || 'oxc'
    // UI 库向导已改为单选（字符串）；兼容旧数组和"不使用"的空值
    const selectedUILibraries = answers.uiLibraries
      ? Array.isArray(answers.uiLibraries)
        ? answers.uiLibraries
        : [answers.uiLibraries]
      : []

    // linter 必须先于 vue-router 执行：
    // vue-router 的 eslint 模式集成（definePage globals、.prettierignore）依赖配置文件已拷贝
    await linterFeatureHandler(true, targetDir, { linter })

    await vueRouterFeatureHandler(useVueRouter, targetDir, { linter })

    // 处理 views 目录和 App.vue
    const viewsDir = path.join(targetDir, 'src/views')
    const appVuePath = path.join(targetDir, 'src/App.vue')

    if (!useVueRouter) {
      // 未使用 vue-router 时，删除 views 目录，替换 App.vue 内容
      if (fs.existsSync(viewsDir)) {
        fs.removeSync(viewsDir)
      }
      if (fs.existsSync(appVuePath) && !hasFeatureMarker(appVuePath)) {
        fs.writeFileSync(appVuePath, '<template>\n  <h1>Hello World</h1>\n</template>\n')
      }
    }

    // 处理其他功能（不包含 UI 库）
    // 注意：featureHandlers 的遍历顺序即执行顺序，axios 已前移至 pinia 之前
    for (const [feature, handler] of Object.entries(featureHandlers)) {
      if (feature === 'vueRouter' || feature === 'linter' || !handler) continue

      if (feature === 'pinia') {
        await handler(selectedFeatures.includes(feature), targetDir, { useVueRouter, linter })
      } else {
        await handler(selectedFeatures.includes(feature), targetDir, { linter })
      }
    }

    // App.vue 条件块必须在 UI/Layout/Pro 之前求值：
    // 这些 handler 会按最终模板结构包裹节点，若先包裹到未选中的 UI 分支，标记清理时会一起删掉
    renderFeatureMarkers(
      appVuePath,
      createFeatureContext({
        features: answers.baseFeatures,
        styleTools: answers.styleTools,
        ui: selectedUILibraries[0],
        linter,
        pro: answers.proComponents === 'yes',
      }),
    )

    // 处理 UI 库（通过 create-ui 模块动态加载处理器）
    for (const uiLib of selectedUILibraries) {
      const handler = await getUILibraryHandler(uiLib)
      if (handler) {
        await handler(true, targetDir)
      }
    }

    // 处理 Layout 组件
    // 根据选择的 UI 库，从 create-ui 中获取对应的 Layout 组件处理器
    // Layout handler 会自动检测已安装的功能（theme/i18n）并触发集成
    // antdv-next 无独立组件模板，复用 ant-design-vue 的（API 兼容），并改写包引用
    const selectedUILibrary = selectedUILibraries.find((lib) =>
      ['ant-design-vue', 'antdv-next', 'antdv-next-mobile', 'element-plus', 'vant'].includes(lib),
    )
    let layoutInstalled = false
    if (useVueRouter && selectedUILibrary) {
      const layoutLib = selectedUILibrary === 'antdv-next' ? 'ant-design-vue' : selectedUILibrary
      const layoutHandler = await getComponentHandler(layoutLib, 'layout')
      if (layoutHandler) {
        await layoutHandler(targetDir)
        layoutInstalled = true
        if (selectedUILibrary === 'antdv-next') {
          rewriteAntdvImportsForAntdvNext(path.join(targetDir, 'src'))
        }
      }
    }

    // Pro 高级组件（跟随所选 UI 库安装）
    if (answers.proComponents === 'yes' && selectedUILibrary) {
      await proComponentsFeatureHandler(true, targetDir, { uiLibrary: selectedUILibrary })
    }

    // 生成根 AGENTS.md（AI 工具的结构化总览 + skills 索引）
    const featureSkillMap = {
      axios: 'axios',
      pinia: 'pinia',
      vueRouter: 'vue-router',
      i18n: 'vue-i18n',
      theme: 'theme',
    }
    const selectedFeatureSkills = selectedFeatures.map((f) => featureSkillMap[f]).filter(Boolean)
    if (layoutInstalled) {
      selectedFeatureSkills.push('ui-layout')
    }
    // skill 文件按选中功能统一落位（安装成功路径的收尾动作）
    for (const skill of selectedFeatureSkills) {
      installSkillDoc(targetDir, skill)
    }
    generateAgentsMd(targetDir, {
      projectName: path.basename(targetDir),
      features: selectedFeatureSkills,
      cliInfo: getCliInfo(),
      linter: answers.linter || 'oxc',
      uiLibrary: selectedUILibrary,
      styleTools: answers.styleTools || [],
      jsx: selectedFeatures.includes('jsx'),
      pro: answers.proComponents === 'yes' && Boolean(selectedUILibrary),
    })
  }

  return {
    getSteps,
    applyFeatures,
  }
}

// 交互系统
const createPromptSystem = async (featureConfig) => {
  const steps = await featureConfig.getSteps()
  let history = []

  const addToHistory = (stepIndex, result) => {
    const step = steps[stepIndex]
    if (Array.isArray(result)) {
      const selectedNames = result
        .map((sel) => step.choices.find((c) => c.value === sel)?.name)
        .filter(Boolean)
        .join('、')
      history.push({
        symbol: chalk.green('◇'),
        question: chalk.green(step.title + '：'),
        answer: selectedNames,
      })
    } else if (typeof result === 'string') {
      const selectedChoice = step.choices?.find((c) => c.value === result)
      history.push({
        symbol: chalk.green('◇'),
        question: chalk.green(step.title + '：'),
        answer: selectedChoice ? selectedChoice.name : result,
      })
    }
  }

  const renderInterface = (state = {}) => {
    console.clear()
    console.log(chalk.green('┌ ') + pastel('Create Vue App - Vue项目创建工具'))
    console.log(chalk.green('│'))
    console.log(chalk.green('◇'), chalk.green(`基础配置集成:`))
    console.log(`${chalk.green('│')}  构建工具- ${chalk.blueBright('vite')}`)
    console.log(
      `${chalk.green('│')}  开发效率- ${chalk.blueBright('unplugin-auto-import、unplugin-components、vue-devtools')}`,
    )
    console.log(`${chalk.green('│')}  类型支持- ${chalk.blueBright('typeScript')}`)
    console.log(
      `${chalk.green('│')}  代码质量- ${chalk.blueBright('eslint + prettier（或oxlint + oxfmt）、stylelint')}`,
    )
    console.log(
      `${chalk.green('│')}  协作规范- ${chalk.blueBright('husky、commitlint、lint-staged')}`,
    )
    console.log(chalk.green('│'))

    history.forEach((item) => {
      console.log(chalk.green(`${item.symbol} ${item.question}`))
      console.log(
        `${chalk.green('│')}  ${item.answer ? chalk.blueBright(item.answer) : chalk.redBright('None')}`,
      )
      console.log(chalk.green('│'))
    })

    const { baseline, reasons } = resolveBrowserBaseline({
      features: state.baseFeatures,
      styleTools: state.styleTools,
      uiLibrary: state.uiLibraries,
    })
    console.log(
      `${chalk.green('│')}  浏览器基线- ${chalk.blueBright(formatBrowserBaseline(baseline))}`,
    )
    if (reasons.length) {
      console.log(`${chalk.green('│')}  基线来源- ${chalk.blueBright(reasons.join('、'))}`)
    }
    console.log(chalk.green('│'))
  }

  const promptUser = async () => {
    history = []
    const state = {
      baseFeatures: [],
      styleTools: [],
      uiLibraries: [],
    }

    let currentStep = 0
    const totalSteps = steps.length

    try {
      while (currentStep < totalSteps) {
        const step = steps[currentStep]
        if (step.condition && !step.condition(state)) {
          currentStep++
          continue
        }

        let result
        renderInterface(state)

        const stepTitle = typeof step.title === 'function' ? step.title(state) : step.title
        const stepDescription =
          typeof step.description === 'function' ? step.description(state) : step.description

        if (step.type === 'input') {
          result = await input({
            message: `${chalk.green(stepTitle + '：')}${chalk.green(stepDescription)}\n${chalk.green('│')}`,
            validate: step.inputValidation,
            default: step.defaultValue,
            theme: step.inputTheme,
          })
        } else if (step.type === 'select') {
          result = await select({
            message: `${chalk.green(stepTitle + '：')}${chalk.green(stepDescription)}\n${chalk.green('│')}`,
            choices: step.choices,
            default: step.defaultValue,
            theme: step.selectTheme,
          })
        } else {
          const choices = step.choices.map((choice) => ({
            name: choice.name,
            value: choice.value,
            checked:
              state[step.field].includes(choice.value) ||
              (step.defaultChecked && step.defaultChecked.includes(choice.value)),
            description: choice.description ? chalk.magenta.italic(choice.description) : undefined,
          }))
          result = await checkbox({
            message: `${chalk.green(stepTitle + '：')}${chalk.green(stepDescription)}`,
            choices: choices,
            validate: step.validate,
            theme: step.checkboxTheme,
          })
        }

        state[step.field] = result
        addToHistory(currentStep, result)
        currentStep++
      }

      renderInterface(state)
      console.log(chalk.green('└'), chalk.green('Done!'))
      return state
    } catch (error) {
      console.log(chalk.green('│'))
      if (error.message?.includes('User force closed')) {
        console.log(`${chalk.green('└')} ${chalk.red('✖ 操作取消')}`)
      } else {
        console.log(`${chalk.green('└')} ${chalk.red(error.message)}`)
      }
      process.exit(1)
    }
  }

  return { promptUser }
}

// 项目创建系统
export const createProject = (answers) => {
  const projectName = answers.projectName
  const projectPath = path.join(process.cwd(), projectName)

  const createProjectStructure = async (targetDir) => {
    const spinner = ora('正在创建项目结构...').start()

    try {
      if (fs.existsSync(targetDir)) {
        throw new Error(`目录 ${projectName} 已存在！`)
      }

      fs.mkdirSync(targetDir)

      try {
        // 复制模板文件 - 使用正确的相对路径
        const currentDir = path.dirname(fileURLToPath(import.meta.url))
        const templateDir = path.join(currentDir, 'template')
        fs.copySync(templateDir, targetDir)

        // 替换 index.html 标题为项目名
        const indexHtmlPath = path.join(targetDir, 'index.html')
        if (fs.existsSync(indexHtmlPath)) {
          const indexHtml = fs.readFileSync(indexHtmlPath, 'utf-8')
          fs.writeFileSync(
            indexHtmlPath,
            indexHtml.replace(/<title>[\s\S]*?<\/title>/, `<title>${projectName}</title>`),
          )
        }
        const { baseline } = resolveBrowserBaseline({
          features: answers.baseFeatures,
          styleTools: answers.styleTools,
          uiLibrary: answers.uiLibraries,
        })
        injectBrowserSupport(indexHtmlPath, baseline)

        // 重命名 gitignore 为 .gitignore（npm 发布时会忽略 .gitignore 文件）
        const gitignorePath = path.join(targetDir, 'gitignore')
        if (fs.existsSync(gitignorePath)) {
          fs.renameSync(gitignorePath, path.join(targetDir, '.gitignore'))
        }

        await initPackageJson(targetDir)
        const featureConfig = createFeatureConfig()
        await featureConfig.applyFeatures(answers, targetDir)

        const featureContext = createFeatureContext({
          features: answers.baseFeatures,
          styleTools: answers.styleTools,
          ui: answers.uiLibraries,
          linter: answers.linter,
          pro: answers.proComponents === 'yes',
        })
        renderFeatureMarkers(path.join(targetDir, 'src/main.ts'), featureContext)
        renderFeatureMarkers(path.join(targetDir, 'src/App.vue'), featureContext)
        renderFeatureMarkers(path.join(targetDir, 'vite.config.ts'), featureContext)
        renderFeatureMarkers(path.join(targetDir, 'index.html'), featureContext)
        renderFeatureMarkers(path.join(targetDir, 'src/assets/styles/main.css'), featureContext)
        assertNoFeatureMarkers(path.join(targetDir, 'src/main.ts'))
        assertNoFeatureMarkers(path.join(targetDir, 'src/App.vue'))
        assertNoFeatureMarkers(path.join(targetDir, 'vite.config.ts'))
        assertNoFeatureMarkers(path.join(targetDir, 'index.html'))
        assertNoFeatureMarkers(path.join(targetDir, 'src/assets/styles/main.css'))
        assertNoFeatureMarkers(path.join(targetDir, 'src/components/Layout/Header.vue'))
        assertNoFeatureMarkers(path.join(targetDir, 'src/components/Layout/index.vue'))
        generateAppReadme(projectName, answers, targetDir)

        // 设置 husky hooks 文件的可执行权限
        const huskyDir = path.join(targetDir, '.husky')
        if (fs.existsSync(huskyDir)) {
          const hookFiles = fs.readdirSync(huskyDir)
          hookFiles.forEach((file) => {
            const hookPath = path.join(huskyDir, file)
            if (fs.statSync(hookPath).isFile()) {
              fs.chmodSync(hookPath, 0o755)
            }
          })
        }
      } catch (error) {
        // 异常中断时回滚并清理目标目录
        fs.removeSync(targetDir)
        throw error
      }

      spinner.succeed('项目结构已创建\n')
    } catch (error) {
      spinner.fail('创建项目结构失败')
      throw error
    }
  }

  const run = async () => {
    console.log(chalk.blue(`\n🚀 创建Vue项目: ${projectName}\n`))

    try {
      await createProjectStructure(projectPath)
      runProInitAiForProject(projectPath)
      const gitInitialized = initGitRepository(projectPath)
      console.log(chalk.green('✅ 项目配置完成！\n'))
      if (gitInitialized) {
        console.log(chalk.green('✅ 已初始化本地 Git 仓库，请安装依赖后自行提交\n'))
      } else {
        console.log(chalk.yellow('⚠ 本地 Git 初始化失败，请检查 git 配置\n'))
      }
      console.log(chalk.yellow('📦 请执行以下命令安装依赖：\n'))
      console.log(chalk.whiteBright(`   cd ${projectName} && pnpm install\n`))
    } catch (error) {
      console.error(chalk.red('❌ 配置失败:'), error.message)
      process.exit(1)
    }
  }

  return { run }
}

export default async () => {
  const featureConfig = createFeatureConfig()
  const promptSystem = await createPromptSystem(featureConfig)
  const answers = await promptSystem.promptUser()
  const project = createProject(answers)
  await project.run()
}
