import { confirm, select } from '@inquirer/prompts'
import chalk from 'chalk'
import fs from 'fs-extra'
import { pastel } from 'gradient-string'
import path from 'path'

/**
 * 可用的功能模块列表
 * @type {Array<{name: string, value: string, description: string, dirPath: string, hasOptions?: boolean}>}
 */
export const features = [
  {
    name: '🧭 Vue Router 路由管理',
    value: 'vue-router',
    description: '添加 Vue Router 路由管理',
    dirPath: 'src/router',
    hasOptions: true,
  },
  {
    name: '🍍 Pinia 状态管理',
    value: 'pinia',
    description: '添加 Pinia 状态管理',
    dirPath: 'src/stores',
  },
  {
    name: '🌐 国际化 (i18n)',
    value: 'vue-i18n',
    description: '添加 vue-i18n 多语言支持',
    dirPath: 'src/i18n',
  },
  {
    name: '🎨 主题切换 (Theme)',
    value: 'theme',
    description: '添加 dark/light/system 主题切换功能',
    dirPath: 'src/theme',
  },
  {
    name: '🎨 Tailwind CSS',
    value: 'tailwindcss',
    description: '添加 Tailwind CSS 原子化 CSS 框架',
    dirPath: null,
  },
  {
    name: '📝 Less 预处理器',
    value: 'less',
    description: '添加 Less CSS 预处理器支持',
    dirPath: null,
  },
  {
    name: '💅 Sass/SCSS 预处理器',
    value: 'sass',
    description: '添加 Sass/SCSS CSS 预处理器支持',
    dirPath: null,
  },
  {
    name: '🌐 Axios 请求封装',
    value: 'axios',
    description: '添加 Axios HTTP 请求封装',
    dirPath: null,
  },
  {
    name: '⚛️ JSX 支持',
    value: 'jsx',
    description: '添加 JSX 语法支持，允许在 Vue 中使用 JSX 编写组件',
    dirPath: null,
  },
]

/**
 * 检测当前目录是否为 Vue 项目
 * @param {string} targetDir - 目标目录
 * @returns {{ valid: boolean, message?: string }}
 */
export function detectVueProject(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  const viteConfigPath = path.join(targetDir, 'vite.config.ts')
  const viteConfigJsPath = path.join(targetDir, 'vite.config.js')

  if (!fs.existsSync(packageJsonPath)) {
    return {
      valid: false,
      message: '当前目录不是一个有效的项目（未找到 package.json）',
    }
  }

  if (!fs.existsSync(viteConfigPath) && !fs.existsSync(viteConfigJsPath)) {
    return {
      valid: false,
      message: '当前目录不是一个 Vite 项目（未找到 vite.config.ts 或 vite.config.js）',
    }
  }

  try {
    const packageJson = fs.readJsonSync(packageJsonPath)
    const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }
    if (!deps.vue) {
      return {
        valid: false,
        message: '当前项目不是一个 Vue 项目（未找到 vue 依赖）',
      }
    }
  } catch (error) {
    return {
      valid: false,
      message: '无法读取 package.json 文件',
    }
  }

  return { valid: true }
}

/**
 * 检测功能目录是否已存在
 * @param {string} featureValue - 功能标识
 * @param {string} targetDir - 目标目录
 * @returns {{ exists: boolean, dirPath?: string }}
 */
export function checkFeatureDir(featureValue, targetDir) {
  const feature = features.find((f) => f.value === featureValue)
  if (!feature) {
    return { exists: false }
  }

  // 特殊处理 axios（检查 request.ts 文件）
  if (featureValue === 'axios') {
    const requestPath = path.join(targetDir, 'src/utils/request.ts')
    return {
      exists: fs.existsSync(requestPath),
      dirPath: 'src/utils/request.ts',
    }
  }

  if (!feature.dirPath) {
    return { exists: false }
  }

  const fullPath = path.join(targetDir, feature.dirPath)
  return {
    exists: fs.existsSync(fullPath),
    dirPath: feature.dirPath,
  }
}

/**
 * 执行功能模块（供 install.js 直接调用）
 * @param {string} featureValue - 功能标识
 */
export async function executeFeature(featureValue) {
  const targetDir = process.cwd()

  const detection = detectVueProject(targetDir)
  if (!detection.valid) {
    console.log(chalk.green('│'))
    console.log(`${chalk.green('└')} ${chalk.red(`✖ ${detection.message}`)}`)
    console.log()
    console.log(chalk.yellow('  请在 Vue 项目根目录下运行此命令'))
    process.exit(1)
  }

  console.log(chalk.green('◇'), chalk.green('检测到 Vue 项目'))
  console.log(chalk.green('│'))

  const dirCheck = checkFeatureDir(featureValue, targetDir)
  if (dirCheck.exists) {
    console.log(`${chalk.green('│')} ${chalk.yellow(`⚠ 检测到 ${dirCheck.dirPath} 目录已存在`)}`)

    const shouldReplace = await confirm({
      message: chalk.green('是否替换现有目录？'),
      default: false,
      theme: {
        prefix: chalk.green('◆'),
      },
    })

    if (!shouldReplace) {
      console.log(chalk.green('│'))
      console.log(`${chalk.green('└')} ${chalk.blue('操作已取消')}`)
      process.exit(0)
    }

    // 删除现有目录
    fs.removeSync(path.join(targetDir, dirCheck.dirPath))
  }

  let options = {}
  const selectedFeature = features.find((f) => f.value === featureValue)
  if (selectedFeature?.hasOptions && featureValue === 'vue-router') {
    console.log(chalk.green('│'))
    const useUnpluginRouter = await confirm({
      message: chalk.green('是否启用文件系统路由 (unplugin-vue-router)？'),
      default: true,
      theme: {
        prefix: chalk.green('◆'),
      },
    })
    options = { useUnpluginRouter }
  }

  console.log(chalk.green('│'))
  console.log(`${chalk.green('└')} ${chalk.blue('正在安装功能模块...')}`)
  console.log()

  const featureModule = await import(`./${featureValue}/index.js`)
  await featureModule.featureHandler(true, targetDir, options)

  console.log()
  console.log(chalk.green('✅ 功能模块安装完成！'))
  console.log()
  console.log(chalk.yellow('请运行以下命令安装新依赖：'))
  console.log(chalk.whiteBright('   pnpm install'))
  console.log()
}

export default async () => {
  const targetDir = process.cwd()

  // 显示界面
  console.clear()
  console.log(chalk.green('┌ ') + pastel('添加Vue功能模块'))
  console.log(chalk.green('│'))

  // 检测是否为 Vue 项目
  const detection = detectVueProject(targetDir)
  if (!detection.valid) {
    console.log(chalk.green('│'))
    console.log(`${chalk.green('└')} ${chalk.red(`✖ ${detection.message}`)}`)
    console.log()
    console.log(chalk.yellow('  请在 Vue 项目根目录下运行此命令'))
    process.exit(1)
  }

  console.log(chalk.green('◇'), chalk.green('检测到 Vue 项目'))
  console.log(chalk.green('│'))

  try {
    const styledFeatures = features.map((f) => ({
      ...f,
      description: f.description ? chalk.magenta.italic(f.description) : undefined,
    }))
    const choice = await select({
      message: chalk.green('请选择要添加的功能：'),
      choices: styledFeatures,
      theme: {
        prefix: chalk.green('◆'),
      },
    })

    // 检查目录是否已存在
    const dirCheck = checkFeatureDir(choice, targetDir)
    if (dirCheck.exists) {
      console.log(chalk.green('│'))
      console.log(`${chalk.green('│')} ${chalk.yellow(`⚠ 检测到 ${dirCheck.dirPath} 目录已存在`)}`)

      const shouldReplace = await confirm({
        message: chalk.green('是否替换现有目录？'),
        default: false,
        theme: {
          prefix: chalk.green('◆'),
        },
      })

      if (!shouldReplace) {
        console.log(chalk.green('│'))
        console.log(`${chalk.green('└')} ${chalk.blue('操作已取消')}`)
        process.exit(0)
      }

      // 特殊处理 axios（删除文件而不是目录）
      if (choice === 'axios' && dirCheck.dirPath?.endsWith('.ts')) {
        fs.removeSync(path.join(targetDir, dirCheck.dirPath))
      } else if (dirCheck.dirPath) {
        fs.removeSync(path.join(targetDir, dirCheck.dirPath))
      }
    }

    let options = {}
    const selectedFeature = features.find((f) => f.value === choice)
    if (selectedFeature?.hasOptions && choice === 'vue-router') {
      console.log(chalk.green('│'))
      const useUnpluginRouter = await confirm({
        message: chalk.green('是否启用文件系统路由 (unplugin-vue-router)？'),
        default: true,
        theme: {
          prefix: chalk.green('◆'),
        },
      })
      options = { useUnpluginRouter }
    }

    console.log(chalk.green('│'))
    console.log(`${chalk.green('└')} ${chalk.blue('正在安装功能模块...')}`)
    console.log()

    const featureModule = await import(`./${choice}/index.js`)
    await featureModule.featureHandler(true, targetDir, options)

    console.log()
    console.log(chalk.green('✅ 功能模块安装完成！'))
    console.log()
    console.log(chalk.yellow('请运行以下命令安装新依赖：'))
    console.log(chalk.whiteBright('   pnpm install'))
    console.log()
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
