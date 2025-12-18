import { input } from '@inquirer/prompts'
import chalk from 'chalk'
import { execSync } from 'child_process'
import fs from 'fs-extra'
import { pastel } from 'gradient-string'
import ora from 'ora'
import path from 'path'
import { fileURLToPath } from 'url'
import { featureHandler as piniaFeatureHandler } from '../create-features/pinia/index.js'
import { featureHandler as axiosFeatureHandler } from '../create-features/axios/index.js'
import { featureHandler as tailwindcssFeatureHandler } from '../create-features/tailwindcss/index.js'
import { featureHandler as vueRouterFeatureHandler } from '../create-features/vue-router/index.js'
import { featureHandler as antDesignVueHandler } from '../create-ui/ant-design-vue/index.js'
import { featureHandler as vantHandler } from '../create-ui/vant/index.js'

const globalThemes = {
  prefix: chalk.green('◆'),
  inputTheme: {
    prefix: chalk.green('◆'),
  },
}

/**
 * 初始化根目录 package.json
 * @param {string} targetDir - 目标项目目录
 * @param {string} projectName - 项目名称
 */
function initRootPackageJson(targetDir, projectName) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.name = projectName
  packageJson.version = '0.0.0'
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

/**
 * 初始化子项目 package.json
 * @param {string} appDir - 应用目录
 * @param {string} appName - 应用名称
 * @param {string} projectName - 项目名称
 */
function initAppPackageJson(appDir, appName, projectName) {
  const packageJsonPath = path.join(appDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.name = `@${projectName}/${appName}`
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

/**
 * 为 apps/web 集成功能
 * @param {string} webDir - web 应用目录
 */
async function integrateWebFeatures(webDir) {
  // 1. vue-router（包含 unpluginVueRouter）- 基础路由功能
  await vueRouterFeatureHandler(true, webDir, { useUnpluginRouter: true })

  // 2. pinia - 状态管理（依赖 vue-router）
  await piniaFeatureHandler(true, webDir, { useVueRouter: true })

  // 3. axios - HTTP 请求（可能依赖 vue-router 进行路由跳转）
  await axiosFeatureHandler(true, webDir)

  // 4. tailwindcss - 样式框架
  await tailwindcssFeatureHandler(true, webDir)

  // 5. ant-design-vue - UI 组件库（最后集成，可能依赖 axios）
  await antDesignVueHandler(true, webDir)
}

/**
 * 为 apps/h5 集成功能
 * @param {string} h5Dir - h5 应用目录
 */
async function integrateH5Features(h5Dir) {
  // 1. vue-router（包含 unpluginVueRouter）- 基础路由功能
  await vueRouterFeatureHandler(true, h5Dir, { useUnpluginRouter: true })

  // 2. pinia - 状态管理（依赖 vue-router）
  await piniaFeatureHandler(true, h5Dir, { useVueRouter: true })

  // 3. axios - HTTP 请求（可能依赖 vue-router 进行路由跳转）
  await axiosFeatureHandler(true, h5Dir)

  // 4. tailwindcss - 样式框架
  await tailwindcssFeatureHandler(true, h5Dir)

  // 5. vant - UI 组件库（最后集成，可能依赖 axios）
  await vantHandler(true, h5Dir)
}

/**
 * 创建项目结构
 * @param {string} projectName - 项目名称
 */
const createProjectStructure = async (projectName) => {
  const projectPath = path.join(process.cwd(), projectName)
  const spinner = ora('正在创建 Monorepo 项目结构...').start()

  try {
    if (fs.existsSync(projectPath)) {
      throw new Error(`目录 ${projectName} 已存在！`)
    }

    // 创建项目目录
    fs.mkdirSync(projectPath)

    // 复制模板文件
    const currentDir = path.dirname(fileURLToPath(import.meta.url))
    const templateDir = path.join(currentDir, 'template')
    fs.copySync(templateDir, projectPath)

    // 重命名 gitignore 为 .gitignore（npm 发布时会忽略 .gitignore 文件）
    const gitignorePath = path.join(projectPath, 'gitignore')
    if (fs.existsSync(gitignorePath)) {
      fs.renameSync(gitignorePath, path.join(projectPath, '.gitignore'))
    }

    // 初始化根目录 package.json
    initRootPackageJson(projectPath, projectName)

    // 初始化 apps/web package.json
    const webDir = path.join(projectPath, 'apps/web')
    initAppPackageJson(webDir, 'web', projectName)

    // 初始化 apps/h5 package.json
    const h5Dir = path.join(projectPath, 'apps/h5')
    initAppPackageJson(h5Dir, 'h5', projectName)

    // 集成功能到 apps/web
    spinner.text = '正在为 apps/web 集成功能...'
    await integrateWebFeatures(webDir)

    // 集成功能到 apps/h5
    spinner.text = '正在为 apps/h5 集成功能...'
    await integrateH5Features(h5Dir)

    // 设置 husky hooks 文件的可执行权限
    const huskyDir = path.join(projectPath, '.husky')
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
      execSync('git init', { cwd: projectPath, stdio: 'ignore' })
      execSync('git config core.hooksPath .husky', { cwd: projectPath, stdio: 'ignore' })
    } catch {
      // git 初始化失败不影响项目创建
    }

    spinner.succeed('Monorepo 项目结构已创建\n')
  } catch (error) {
    spinner.fail('创建项目结构失败')
    throw error
  }
}

/**
 * 交互式输入项目名称
 */
const promptProjectName = async () => {
  console.clear()
  console.log(chalk.green('┌ ') + pastel('Create Monorepo - Monorepo项目创建工具'))
  console.log(chalk.green('│'))
  console.log(chalk.green('◇'), chalk.green(`基础配置:`))
  console.log(`${chalk.green('│')}  包管理- ${chalk.blueBright('pnpm workspace')}`)
  console.log(`${chalk.green('│')}  项目结构- ${chalk.blueBright('apps/web、apps/h5、shared')}`)
  console.log(`${chalk.green('│')}  代码质量- ${chalk.blueBright('eslint、stylelint、prettier')}`)
  console.log(
    `${chalk.green('│')}  协作规范- ${chalk.blueBright('husky、commitlint、lint-staged')}`,
  )
  console.log(chalk.green('│'))
  console.log(chalk.green('◇'), chalk.green(`集成功能:`))
  console.log(
    `${chalk.green('│')}  通用功能- ${chalk.blueBright('pinia、axios、tailwindcss、vue-router、unpluginVueRouter')}`,
  )
  console.log(`${chalk.green('│')}  apps/web- ${chalk.blueBright('ant-design-vue')}`)
  console.log(`${chalk.green('│')}  apps/h5- ${chalk.blueBright('vant')}`)
  console.log(chalk.green('│'))

  try {
    const projectName = await input({
      message: `${chalk.green('项目名称：')}${chalk.green('请输入 Monorepo 项目的名称（tab键填充默认值）')}\n${chalk.green('│')}`,
      default: 'monorepo-project',
      validate: (value) => {
        if (!value.trim()) return '项目名称不能为空'
        if (!/^[a-zA-Z0-9_-]+$/.test(value)) {
          return '项目名称只能包含字母、数字、下划线和连字符'
        }
        if (fs.existsSync(path.join(process.cwd(), value))) {
          return '项目目录已存在，请换个项目名称'
        }
        return true
      },
      theme: globalThemes.inputTheme,
    })

    console.log(chalk.green('│'))
    console.log(chalk.green('◇'), chalk.green(`项目名称：`), chalk.blueBright(projectName))
    console.log(chalk.green('└'), chalk.green('Done!'))

    return projectName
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

/**
 * 主函数
 */
export default async () => {
  console.clear()
  console.log(chalk.green('┌ ') + chalk.blue('🛠️ 创建Monorepo项目'))
  console.log(chalk.green('│'))
  console.log(chalk.green('◇') + ' 基于pnpm workspace的monorepo项目')
  console.log(chalk.green('│'))

  try {
    const projectName = await promptProjectName()
    await createProjectStructure(projectName)

    console.log(chalk.green('✅ Monorepo 项目配置完成！\n'))
    console.log(chalk.yellow('📦 请执行以下命令安装依赖：\n'))
    console.log(chalk.whiteBright(`   cd ${projectName} && pnpm install\n`))
  } catch (error) {
    console.error(chalk.red('❌ 配置失败:'), error.message)
    process.exit(1)
  }
}
