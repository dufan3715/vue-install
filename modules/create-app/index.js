import { checkbox, input } from '@inquirer/prompts'
import chalk from 'chalk'
import { execSync } from 'child_process'
import fs from 'fs-extra'
import { pastel } from 'gradient-string'
import ora from 'ora'
import path from 'path'
import { fileURLToPath } from 'url'
import { getPackageVersion } from '../../utils/packageHelpers.js'
import {
  addArrayElement,
  addImport,
  addStatementBefore,
  modifyObjectProperty,
  removeArrayElement,
  removeExportDeclaration,
  removeImport,
} from '../../utils/tsMorphHelpers.js'
import { featureHandler as layoutFeatureHandler } from '../create-components/layout/index.js'
import { featureHandler as piniaFeatureHandler } from '../create-features/pinia/index.js'
import { featureHandler as themeFeatureHandler } from '../create-features/theme/index.js'
import { featureHandler as i18nFeatureHandler } from '../create-features/vue-i18n/index.js'
import { featureHandler as vueRouterFeatureHandler } from '../create-features/vue-router/index.js'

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

async function initPackageJson(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.name = path.basename(targetDir)
  packageJson.version = '0.0.0'

  const dependencies = packageJson.dependencies || {}
  const devDependencies = packageJson.devDependencies || {}

  dependencies['vue'] = `^${await getPackageVersion('vue', '3.5.24')}`
  devDependencies['vite-plugin-vue-devtools'] =
    `^${await getPackageVersion('vite-plugin-vue-devtools', '8.0.3')}`
  devDependencies['unplugin-auto-import'] =
    `^${await getPackageVersion('unplugin-auto-import', '20.2.0')}`
  devDependencies['unplugin-vue-components'] =
    `^${await getPackageVersion('unplugin-vue-components', '30.0.0')}`

  packageJson.dependencies = dependencies
  packageJson.devDependencies = devDependencies
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

// 统一的配置系统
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
        if (!/^[a-zA-Z0-9_-]+$/.test(value)) return '项目名称只能包含中英文、数字、下划线'
        if (fs.existsSync(path.join(process.cwd(), value))) return '项目目录已存在，请换个项目名称'
        return true
      },
      inputTheme: globalThemes.inputTheme,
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
      ],
      defaultChecked: ['vueRouter', 'pinia'],
      condition: null,
      checkboxTheme: globalThemes.checkboxTheme,
    },
    {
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

  // 功能处理映射
  const featureHandlers = {
    // vueRouter 和 unpluginVueRouter 合并处理
    vueRouter: null, // 占位，在 applyFeatures 中特殊处理

    pinia: piniaFeatureHandler,

    i18n: i18nFeatureHandler,

    theme: themeFeatureHandler,

    tailwindcss: async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.devDependencies['tailwindcss'] =
        `^${await getPackageVersion('tailwindcss', '4.1.17')}`
      packageJson.devDependencies['@tailwindcss/vite'] =
        `^${await getPackageVersion('@tailwindcss/vite', '4.1.17')}`
      packageJson.devDependencies['prettier-plugin-tailwindcss'] =
        `^${await getPackageVersion('prettier-plugin-tailwindcss', '0.7.2')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

      const viteConfigPath = path.join(targetDir, 'vite.config.ts')
      addImport(viteConfigPath, {
        defaultImport: 'tailwindcss',
        moduleSpecifier: '@tailwindcss/vite',
      })
      addArrayElement(viteConfigPath, {
        arrayPath: 'plugins',
        element: 'tailwindcss()',
        position: 'end',
        checkDuplicate: (text) => text.includes('tailwindcss()'),
      })

      const prettierPath = path.join(targetDir, 'prettier.config.js')
      addArrayElement(prettierPath, {
        arrayPath: 'plugins',
        element: "'prettier-plugin-tailwindcss'",
        position: 'start',
        checkDuplicate: (text) => text.includes("'prettier-plugin-tailwindcss'"),
      })

      const mainCssPath = path.join(targetDir, 'src/assets/styles/main.css')
      let mainCss = fs.readFileSync(mainCssPath, 'utf-8')
      mainCss = `@import 'tailwindcss';\n\n${mainCss}`
      fs.writeFileSync(mainCssPath, mainCss)
    },

    less: async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.devDependencies['less'] = `^${await getPackageVersion('less', '4.4.2')}`
      packageJson.devDependencies['stylelint-config-standard-less'] =
        `^${await getPackageVersion('stylelint-config-standard-less', '3.0.1')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
    },

    sass: async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.devDependencies['sass'] = `^${await getPackageVersion('sass', '1.94.0')}`
      packageJson.devDependencies['stylelint-config-standard-scss'] =
        `^${await getPackageVersion('stylelint-config-standard-scss', '16.0.0')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
    },

    'ant-design-vue': async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.dependencies['ant-design-vue'] =
        `^${await getPackageVersion('ant-design-vue', '4.2.6')}`
      packageJson.dependencies['@ant-design/icons-vue'] =
        `^${await getPackageVersion('@ant-design/icons-vue', '7.0.1')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

      // 配置 unplugin-vue-components 自动导入（Ant Design Vue 只需要配置 Components）
      const viteConfigPath = path.join(targetDir, 'vite.config.ts')
      addImport(viteConfigPath, {
        namedImports: ['AntDesignVueResolver'],
        moduleSpecifier: 'unplugin-vue-components/resolvers',
      })
      addArrayElement(viteConfigPath, {
        arrayPath: 'Components.resolvers',
        element: 'AntDesignVueResolver({ importStyle: false })',
        position: 'end',
        checkDuplicate: (text) => text.includes('AntDesignVueResolver'),
      })
    },

    'element-plus': async (selected, targetDir) => {
      if (!selected) return
      const packageJsonPath = path.join(targetDir, 'package.json')
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJson.dependencies['element-plus'] =
        `^${await getPackageVersion('element-plus', '2.11.7')}`
      packageJson.dependencies['@element-plus/icons-vue'] =
        `^${await getPackageVersion('@element-plus/icons-vue', '2.3.2')}`
      fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })

      // 配置 unplugin-auto-import 和 unplugin-vue-components 自动导入
      const viteConfigPath = path.join(targetDir, 'vite.config.ts')
      addImport(viteConfigPath, {
        namedImports: ['ElementPlusResolver'],
        moduleSpecifier: 'unplugin-vue-components/resolvers',
      })

      // Element Plus 需要同时配置 AutoImport 和 Components 的 resolvers
      addArrayElement(viteConfigPath, {
        arrayPath: 'AutoImport.resolvers',
        element: 'ElementPlusResolver()',
        position: 'end',
        checkDuplicate: (text) => text.includes('ElementPlusResolver'),
      })
      addArrayElement(viteConfigPath, {
        arrayPath: 'Components.resolvers',
        element: "ElementPlusResolver({ importStyle: 'sass' })",
        position: 'end',
        checkDuplicate: (text) => text.includes('ElementPlusResolver'),
      })
    },
  }

  const applyFeatures = async (answers, targetDir) => {
    const selectedFeatures = [
      ...(answers.baseFeatures || []),
      ...(answers.routerEnhancement || []),
      ...(answers.styleTools || []),
      ...(answers.uiLibraries || []),
    ]

    // 特殊处理 vueRouter（合并 unpluginVueRouter）
    const useVueRouter = selectedFeatures.includes('vueRouter')
    const useUnpluginRouter = selectedFeatures.includes('unpluginVueRouter')
    await vueRouterFeatureHandler(useVueRouter, targetDir, { useUnpluginRouter })

    // 处理其他功能
    for (const [feature, handler] of Object.entries(featureHandlers)) {
      if (feature === 'vueRouter' || !handler) continue
      await handler(selectedFeatures.includes(feature), targetDir)
    }

    // 处理 Layout 组件
    // 根据选择的 UI 库，复制对应的 Layout 模板
    // Layout handler 会自动检测已安装的功能（theme/i18n）并触发集成
    const selectedUILibrary = answers.uiLibraries?.find((lib) =>
      ['ant-design-vue', 'element-plus'].includes(lib),
    )
    await layoutFeatureHandler(selectedUILibrary, targetDir)
  }

  return {
    getSteps,
    applyFeatures,
  }
}

// 交互系统
const createPromptSystem = (featureConfig) => {
  const steps = featureConfig.getSteps()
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
      history.push({
        symbol: chalk.green('◇'),
        question: chalk.green(step.title + '：'),
        answer: result,
      })
    }
  }

  const renderInterface = () => {
    console.clear()
    console.log(chalk.green('┌ ') + pastel('Create Vue App - Vue项目创建工具'))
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

    history.forEach((item) => {
      console.log(chalk.green(`${item.symbol} ${item.question}`))
      console.log(
        `${chalk.green('│')}  ${item.answer ? chalk.blueBright(item.answer) : chalk.redBright('None')}`,
      )
      console.log(chalk.green('│'))
    })
  }

  const promptUser = async () => {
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
        if (step.condition && !step.condition(state)) {
          currentStep++
          continue
        }

        let result
        renderInterface()

        if (step.type === 'input') {
          result = await input({
            message: `${chalk.green(step.title + '：')}${chalk.green(step.description)}\n${chalk.green('│')}`,
            validate: step.inputValidation,
            default: step.defaultValue,
            theme: step.inputTheme,
          })
        } else {
          const choices = step.choices.map((choice) => ({
            name: choice.name,
            value: choice.value,
            checked:
              state[step.field].includes(choice.value) ||
              (step.defaultChecked && step.defaultChecked.includes(choice.value)),
            description: choice.description,
          }))
          result = await checkbox({
            message: `${chalk.green(step.title + '：')}${chalk.green(step.description)}`,
            choices: choices,
            theme: step.checkboxTheme,
          })
        }

        state[step.field] = result
        addToHistory(currentStep, result)
        currentStep++
      }

      renderInterface()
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
const createProject = (answers) => {
  const projectName = answers.projectName
  const projectPath = path.join(process.cwd(), projectName)

  const createProjectStructure = async (targetDir) => {
    const spinner = ora('正在创建项目结构...').start()

    try {
      if (fs.existsSync(targetDir)) {
        throw new Error(`目录 ${projectName} 已存在！`)
      }

      fs.mkdirSync(targetDir)

      // 复制模板文件 - 使用正确的相对路径
      const currentDir = path.dirname(fileURLToPath(import.meta.url))
      const templateDir = path.join(currentDir, 'template')
      fs.copySync(templateDir, targetDir)

      await initPackageJson(targetDir)
      const featureConfig = createFeatureConfig()
      await featureConfig.applyFeatures(answers, targetDir)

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

      // 初始化 git 并配置 husky hooks 路径
      try {
        execSync('git init', { cwd: targetDir, stdio: 'ignore' })
        execSync('git config core.hooksPath .husky', { cwd: targetDir, stdio: 'ignore' })
      } catch {
        // git 初始化失败不影响项目创建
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
      console.log(chalk.green('✅ 项目配置完成！\n'))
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
  const promptSystem = createPromptSystem(featureConfig)
  const answers = await promptSystem.promptUser()
  const project = createProject(answers)
  await project.run()
}
