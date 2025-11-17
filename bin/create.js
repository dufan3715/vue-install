#!/usr/bin/env node

import { Command } from 'commander'
import { checkbox, input, confirm } from '@inquirer/prompts'
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'
import ora from 'ora'
import chalk from 'chalk'
import { pastel } from 'gradient-string'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const viteConfigPluginsRegex = /plugins:\s*\[([^\]]*)\]/
const autoImportImportsRegex = /imports:\s*\[([^\]]*)\]/

// 全局主题配置
const globalThemes = {
  prefix: chalk.green('◆'),
  checkboxTheme: {
    prefix: chalk.green('◆'),
    icon: { unchecked: '  ◻', checked: `  ${chalk.greenBright('◼')}`, cursor: '▶' },
  },
  inputTheme: {
    prefix: chalk.green('◆'),
  },
}

async function getVersion(packageName, defaultVersion) {
  try {
    const result = execSync(`npm view ${packageName} version`, { encoding: 'utf-8' })
    const latestVersion = result.trim()
    if (defaultVersion && latestVersion.split('.')[0] > defaultVersion.split('.')[0]) {
      return defaultVersion
    }
    return latestVersion
  } catch (error) {
    console.warn(`Failed to get latest version for ${packageName}:`, error.message)
    if (defaultVersion) {
      return defaultVersion
    } else {
      throw error
    }
  }
}

async function initPackageJson(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.name = path.basename(targetDir)
  packageJson.version = '0.0.0'

  const dependencies = packageJson.dependencies || {}
  const devDependencies = packageJson.devDependencies || {}

  dependencies['vue'] = `^${await getVersion('vue', '3.5.24')}`
  devDependencies['vite-plugin-vue-devtools'] =
    `^${await getVersion('vite-plugin-vue-devtools', '8.0.3')}`
  devDependencies['unplugin-auto-import'] = `^${await getVersion('unplugin-auto-import', '20.2.0')}`
  devDependencies['unplugin-vue-components'] =
    `^${await getVersion('unplugin-vue-components', '30.0.0')}`

  packageJson.dependencies = dependencies
  packageJson.devDependencies = devDependencies
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

// 统一的配置系统
const createFeatureConfig = () => {
  const allFeatures = [
    {
      id: 'project-name',
      title: '项目名称',
      description: '请输入Vue项目的名称（支持中英文、数字、下划线，tab键填充默认值）',
      type: 'input',
      field: 'projectName',
      defaultValue: 'qin-vue-project',
      condition: null,
      inputValidation: (value) => {
        if (!value.trim()) return '项目名称不能为空'
        if (!/^[a-zA-Z0-9_-]+$/.test(value)) return '项目名称只能包含中英文、数字、下划线'
        if (fs.existsSync(path.join(process.cwd(), value))) return '项目目录已存在，请换个项目名称'
        return true
      },
      inputTheme: globalThemes.inputTheme,
    },
    {
      id: 'base-features',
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
      ],
      defaultChecked: ['vueRouter', 'pinia'],
      condition: null,
      checkboxTheme: globalThemes.checkboxTheme,
    },
    {
      id: 'router-enhancement',
      title: '路由增强功能',
      description: '选择路由系统的增强功能 (↑/↓切换，空格选择，a全选，回车确认)',
      type: 'checkbox',
      field: 'routerEnhancement',
      choices: [
        {
          name: 'Unplugin Vue Router',
          value: 'unpluginVueRouter',
          description: '基于文件系统的自动路由生成',
        },
      ],
      defaultChecked: ['unpluginVueRouter'],
      condition: (state) => state.baseFeatures && state.baseFeatures.includes('vueRouter'),
      checkboxTheme: globalThemes.checkboxTheme,
    },
    {
      id: 'style-tools',
      title: '样式工具',
      description: '选择CSS预处理器和样式框架 (↑/↓切换，空格选择，a全选，回车确认)',
      type: 'checkbox',
      field: 'styleTools',
      choices: [
        {
          name: 'Tailwind CSS',
          value: 'tailwindcss',
          description: '原子化CSS框架，提供丰富的工具类',
        },
        { name: 'Less', value: 'less', description: '动态样式语言，支持变量和嵌套' },
        { name: 'Sass (SCSS)', value: 'sass', description: '强大的CSS预处理器，提供高级特性' },
      ],
      defaultChecked: ['tailwindcss', 'less'],
      condition: null,
      checkboxTheme: globalThemes.checkboxTheme,
    },
    {
      id: 'ui-libraries',
      title: 'UI组件库',
      description: '选择Vue UI组件库 (↑/↓切换，空格选择，a全选，回车确认)',
      type: 'checkbox',
      field: 'uiLibraries',
      choices: [
        {
          name: 'Ant Design Vue',
          value: 'ant-design-vue',
          description: '这里是 Ant Design 的 Vue 实现，开发和服务于企业级后台产品。',
        },
        {
          name: 'Element Plus',
          value: 'element-plus',
          description: '基于 Vue 3，面向设计师和开发者的组件库',
        },
      ],
      defaultChecked: ['ant-design-vue'],
      condition: null,
      checkboxTheme: globalThemes.checkboxTheme,
    },
  ]

  // 获取步骤配置
  const getSteps = () => allFeatures
  const getBaseFeatures = () => allFeatures.find((f) => f.id === 'base-features')?.choices || []
  const getRouterEnhancement = () =>
    allFeatures.find((f) => f.id === 'router-enhancement')?.choices || []
  const getStyleTools = () => allFeatures.find((f) => f.id === 'style-tools')?.choices || []
  const getUILibraries = () => allFeatures.find((f) => f.id === 'ui-libraries')?.choices || []

  // 功能处理映射
  const featureHandlers = {
    vueRouter: async (selected, targetDir) => {
      if (!selected) {
        fs.removeSync(path.join(targetDir, 'src/router'))
        return
      }
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.dependencies['vue-router'] = `^${await getVersion('vue-router', '4.6.3')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

      const mainTsPath = path.join(targetDir, 'src/main.ts')
      let mainTs = fs.readFileSync(mainTsPath, 'utf-8')
      const importRouter = `import router from '@/router'`
      const use = `app.use(router)`
      mainTs = `${importRouter}\n${mainTs}`.replace(/(app.mount\()/, `${use}\n$1`)
      fs.writeFileSync(mainTsPath, mainTs)

      const viteConfigPath = path.join(targetDir, 'vite.config.ts')
      let viteConfigTs = fs.readFileSync(viteConfigPath, 'utf-8')
      viteConfigTs = viteConfigTs.replace(autoImportImportsRegex, `imports: [$1, 'vue-router']`)
      fs.writeFileSync(viteConfigPath, viteConfigTs)
    },

    pinia: async (selected, targetDir) => {
      if (!selected) {
        fs.removeSync(path.join(targetDir, 'src/stores'))
        return
      }
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.dependencies['pinia'] = `^${await getVersion('pinia', '3.0.4')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

      const mainTsPath = path.join(targetDir, 'src/main.ts')
      let mainTs = fs.readFileSync(mainTsPath, 'utf-8')
      const importPinia = `import { createPinia } from 'pinia'`
      const use = `app.use(createPinia())`
      mainTs = `${importPinia}\n${mainTs}`.replace(/(app.mount\()/, `${use}\n$1`)
      fs.writeFileSync(mainTsPath, mainTs)

      const viteConfigPath = path.join(targetDir, 'vite.config.ts')
      let viteConfigTs = fs.readFileSync(viteConfigPath, 'utf-8')
      viteConfigTs = viteConfigTs.replace(autoImportImportsRegex, `imports: [$1, 'pinia']`)
      fs.writeFileSync(viteConfigPath, viteConfigTs)
    },

    i18n: async (selected, targetDir) => {
      if (!selected) {
        fs.removeSync(path.join(targetDir, 'src/i18n'))
        return
      }

      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.dependencies['vue-i18n'] = `^${await getVersion('vue-i18n', '11.1.12')}`
      packageJson.devDependencies['@intlify/unplugin-vue-i18n'] =
        `^${await getVersion('@intlify/unplugin-vue-i18n', '11.0.1')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

      const viteConfigPath = path.join(targetDir, 'vite.config.ts')
      let viteConfigTs = fs.readFileSync(viteConfigPath, 'utf-8')
      const import1 = `import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'`
      viteConfigTs = `${import1}\n${viteConfigTs}`
      const vueI18nPlugin = `
    VueI18nPlugin({
      include: [path.resolve(__dirname, './src/**/locales/**')],
    })`
      viteConfigTs = viteConfigTs.replace(viteConfigPluginsRegex, `plugins: [${vueI18nPlugin},$1]`)
      viteConfigTs = viteConfigTs.replace(autoImportImportsRegex, `imports: [$1, 'vue-i18n']`)
      fs.writeFileSync(viteConfigPath, viteConfigTs)

      const tsconfigAppPath = path.join(targetDir, 'tsconfig.app.json')
      const tsconfigApp = fs.readJsonSync(tsconfigAppPath)
      tsconfigApp.compilerOptions.types.push('@intlify/unplugin-vue-i18n/messages')
      fs.writeJsonSync(tsconfigAppPath, tsconfigApp, { spaces: 2 })

      const mainTsPath = path.join(targetDir, 'src/main.ts')
      let mainTs = fs.readFileSync(mainTsPath, 'utf-8')
      const importI18n = `import i18n from '@/i18n'`
      const use = `app.use(i18n)`
      mainTs = `${importI18n}\n${mainTs}`.replace(/(app.mount\()/, `${use}\n$1`)
      fs.writeFileSync(mainTsPath, mainTs)

      const vscodeExtensionsPath = path.join(targetDir, '.vscode/extensions.json')
      const vscodeExtensions = fs.readJsonSync(vscodeExtensionsPath)
      vscodeExtensions.recommendations.push('lokalise.i18n-ally')
      fs.writeJsonSync(vscodeExtensionsPath, vscodeExtensions, { spaces: 2 })
    },

    unpluginVueRouter: async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.devDependencies['unplugin-vue-router'] =
        `^${await getVersion('unplugin-vue-router', '0.16.1')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

      const routerPath = path.join(targetDir, 'src/router/index.ts')
      let routerTs = fs.readFileSync(routerPath, 'utf-8')
      const importRoutes = `import { routes } from 'vue-router/auto-routes'`
      const regex = /export\s+const\s+routes[\s\S]*?(?=const\s+router\s*=\s*createRouter)/
      routerTs = `${importRoutes}\n${routerTs}`.replace(regex, '')
      fs.writeFileSync(routerPath, routerTs)

      const tsconfigAppPath = path.join(targetDir, 'tsconfig.app.json')
      const tsconfigApp = fs.readJsonSync(tsconfigAppPath)
      tsconfigApp.compilerOptions.types.push('unplugin-vue-router/client')
      fs.writeJsonSync(tsconfigAppPath, tsconfigApp, { spaces: 2 })

      const viteConfigPath = path.join(targetDir, 'vite.config.ts')
      let viteConfigTs = fs.readFileSync(viteConfigPath, 'utf-8')
      const import1 = `import VueRouter from 'unplugin-vue-router/vite'`
      const import2 = `import { VueRouterAutoImports } from 'unplugin-vue-router'`
      viteConfigTs = `${import1}\n${import2}\n${viteConfigTs}`
      const vueRouterOptions = `
    VueRouter({
      routesFolder: [{ src: 'src/views' }],
    })`
      viteConfigTs = viteConfigTs.replace(
        viteConfigPluginsRegex,
        `plugins: [${vueRouterOptions},$1]`,
      )
      viteConfigTs = viteConfigTs.replace(autoImportImportsRegex, (match, p1) => {
        const modifiedImports = p1.replace(/'vue-router'/g, 'VueRouterAutoImports')
        return `imports: [${modifiedImports}]`
      })
      fs.writeFileSync(viteConfigPath, viteConfigTs)

      const eslintConfigPath = path.join(targetDir, 'eslint.config.ts')
      let eslintConfigTs = fs.readFileSync(eslintConfigPath, 'utf-8')
      eslintConfigTs = eslintConfigTs.replace(
        `export default defineConfig([`,
        `export default defineConfig([\n\t{
    languageOptions: {
      globals: {
        definePage: 'readonly',
      },
    },
  },`,
      )
      fs.writeFileSync(eslintConfigPath, eslintConfigTs)
    },

    tailwindcss: async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.devDependencies['tailwindcss'] = `^${await getVersion('tailwindcss', '4.1.17')}`
      packageJson.devDependencies['@tailwindcss/vite'] =
        `^${await getVersion('@tailwindcss/vite', '4.1.17')}`
      packageJson.devDependencies['prettier-plugin-tailwindcss'] =
        `^${await getVersion('prettier-plugin-tailwindcss', '0.7.1')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

      const prettierPath = path.join(targetDir, 'prettier.config.js')
      let prettierConfig = fs.readFileSync(prettierPath, 'utf-8')
      prettierConfig = prettierConfig.replace(
        `export default {`,
        `export default {\n  plugins: ['prettier-plugin-tailwindcss'],`,
      )
      fs.writeFileSync(prettierPath, prettierConfig)

      const mainCssPath = path.join(targetDir, 'src/assets/styles/main.css')
      let mainCss = fs.readFileSync(mainCssPath, 'utf-8')
      mainCss = `@import url('tailwindcss');\n\n${mainCss}`
      fs.writeFileSync(mainCssPath, mainCss)
    },

    less: async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.devDependencies['less'] = `^${await getVersion('less', '4.4.2')}`
      packageJson.devDependencies['stylelint-config-standard-less'] =
        `^${await getVersion('stylelint-config-standard-less', '3.0.1')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
    },

    sass: async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.devDependencies['sass'] = `^${await getVersion('sass', '1.94.0')}`
      packageJson.devDependencies['stylelint-config-standard-scss'] =
        `^${await getVersion('stylelint-config-standard-scss', '16.0.0')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
    },

    'ant-design-vue': async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.dependencies['ant-design-vue'] = `^${await getVersion('ant-design-vue', '4.2.6')}`
      packageJson.dependencies['@ant-design/icons-vue'] =
        `^${await getVersion('@ant-design/icons-vue', '7.0.1')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
    },

    'element-plus': async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.dependencies['element-plus'] = `^${await getVersion('element-plus', '2.11.7')}`
      packageJson.dependencies['@element-plus/icons-vue'] =
        `^${await getVersion('@element-plus/icons-vue', '2.3.2')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
    },
  }

  const applyFeatures = async (answers, targetDir) => {
    const selectedFeatures = [
      ...(answers.baseFeatures || []),
      ...(answers.routerEnhancement || []),
      ...(answers.styleTools || []),
      ...(answers.uiLibraries || []),
    ]

    // 顺序执行以避免竞态条件
    for (const feature of selectedFeatures) {
      if (featureHandlers[feature]) {
        await featureHandlers[feature](true, targetDir)
      }
    }
  }

  return {
    getSteps,
    getBaseFeatures,
    getRouterEnhancement,
    getStyleTools,
    getUILibraries,
    applyFeatures,
  }
}

// 交互系统
const createPromptSystem = (featureConfig) => {
  const steps = featureConfig.getSteps()

  // 历史记录存储
  let history = []

  // 添加历史记录
  const addToHistory = (stepIndex, result) => {
    const step = steps[stepIndex]
    if (Array.isArray(result)) {
      // 多选结果
      const selectedNames = result
        .map((sel) => step.choices.find((c) => c.value === sel)?.name)
        .filter(Boolean)
        .join('、')
      history.push({
        symbol: chalk.green('◇'),
        question: chalk.green(step.title + ':'),
        answer: selectedNames,
      })
    } else if (typeof result === 'string') {
      history.push({
        symbol: chalk.green('◇'),
        question: chalk.green(step.title + ':'),
        answer: result,
      })
    }
  }

  // 生成完整界面的渲染函数
  const renderInterface = (showFailed = false) => {
    console.clear()

    // 标题框
    console.log(chalk.green('┌ ') + pastel('Create Vue Template - 开箱即用的vue项目创建工具'))
    console.log(chalk.green('│'))
    console.log(chalk.green('◇'), chalk.green(`基础配置集成:`))
    console.log(`${chalk.green('│')}  构建工具- ${chalk.blueBright('vite (rolldown)')}`)
    console.log(
      `${chalk.green('│')}  开发效率- ${chalk.blueBright('unplugin-auto-import、unplugin-components、vue-devtools')}`,
    )
    console.log(`${chalk.green('│')}  类型支持- ${chalk.blueBright('typeScript')}`)
    console.log(`${chalk.green('│')}  代码质量- ${chalk.blueBright('eslint、stylelint、prettier')}`)
    console.log(
      `${chalk.green('│')}  协作规范- ${chalk.blueBright('husky、commitlint、lint-staged')}`,
    )
    console.log(chalk.green('│'))

    // 显示历史记录（已完成的步骤）
    history.forEach((item) => {
      console.log(chalk.gray(`${item.symbol} ${item.question}`))
      console.log(
        `${chalk.green('│')}  ${item.answer ? chalk.blueBright(item.answer) : chalk.redBright('None')}`,
      )
      console.log(chalk.green('│'))
    })

    // 如果失败显示，先显示选项（如果适用），然后显示└和取消提示
    if (showFailed) {
      console.log(`${chalk.green('└')} ${chalk.red('✖ 操作取消')}`)
    }
  }

  // 主交互函数
  const promptUser = async () => {
    // 重置历史记录
    history = []

    const state = {
      baseFeatures: [],
      routerEnhancement: [],
      styleTools: [],
      uiLibraries: [],
    }

    let currentStep = 0
    const totalSteps = steps.length

    try {
      while (currentStep < totalSteps) {
        const step = steps[currentStep]

        // 检查条件是否满足（比如路由增强是否需要Vue Router）
        if (step.condition && !step.condition(state)) {
          currentStep++
          continue
        }

        let result
        // 渲染完整界面
        renderInterface()

        if (step.type === 'input') {
          // 输入类型的步骤
          result = await input({
            message: `${chalk.gray(step.title)}: ${chalk.gray(step.description)}\n${chalk.green('│')}`,
            validate: step.inputValidation,
            default: step.defaultValue,
            theme: step.inputTheme,
          })
        } else {
          // 选择类型的步骤
          const choices = step.choices.map((choice) => ({
            name: choice.name,
            value: choice.value,
            checked:
              state[step.field].includes(choice.value) ||
              (step.defaultChecked && step.defaultChecked.includes(choice.value)),
            description: choice.description,
          }))

          result = await checkbox({
            message: `${chalk.gray(step.title)}: ${chalk.gray(step.description)}`,
            choices: choices,
            theme: step.checkboxTheme,
          })
        }

        // 处理状态和历史记录

        state[step.field] = result

        addToHistory(currentStep, result)

        // 进入下一步
        currentStep++
      }

      // 所有步骤完成后显示完整的历史界面
      renderInterface()
      console.log(`${chalk.green('└')} Done`)

      return state
    } catch (error) {
      // 保存当前状态以显示取消界面
      renderInterface(true)
      process.exit(0)
    }
  }

  return {
    promptUser,
  }
}

// 项目创建系统
const createProject = (answers) => {
  const projectName = answers.projectName
  const projectPath = path.join(process.cwd(), projectName)

  // 创建项目结构函数
  const createProjectStructure = async (targetDir) => {
    const spinner = ora('正在创建项目结构...').start()

    try {
      // 检查目标目录是否存在
      if (fs.existsSync(targetDir)) {
        throw new Error(`目录 ${projectName} 已存在！`)
      }

      fs.mkdirSync(targetDir)

      // 复制模板文件
      const templateDir = path.join(__dirname, '..', 'template')
      fs.copySync(templateDir, targetDir)

      // 配置基础项目
      await initPackageJson(targetDir)

      // 应用选中的功能
      const featureConfig = createFeatureConfig()
      await featureConfig.applyFeatures(answers, targetDir)

      spinner.succeed('项目结构已创建\n')
    } catch (error) {
      spinner.fail('创建项目结构失败')
      throw error
    }
  }

  // 主执行函数
  const run = async () => {
    console.log(chalk.blue(`\n🚀 创建项目: ${projectName}\n`))
    console.log()

    try {
      await createProjectStructure(projectPath)

      console.log(chalk.green('✅ 项目配置完成！\n'))
      console.log(
        chalk.yellow(
          '⚠️  git仓库未初始化或依赖未安装，husky未初始化，你可以执行以下命令进行初始化：\n',
        ),
      )
      console.log(chalk.greenBright(`  cd ${projectName} && git init && pnpm install`))
      console.log()
    } catch (error) {
      console.error(chalk.red('❌ 配置失败:'), error.message)
      process.exit(1)
    }
  }

  return {
    run,
  }
}

const program = new Command()

program
  .name('qin-vue-project')
  .description('创建一个新的 Vue 3 项目，支持自定义功能配置')
  .version('1.0.0')
  .action(async () => {
    // 创建功能配置和交互系统
    const featureConfig = createFeatureConfig()
    const promptSystem = createPromptSystem(featureConfig)
    const answers = await promptSystem.promptUser()

    // 创建项目
    const project = createProject(answers)
    await project.run()
  })

program.parse()
