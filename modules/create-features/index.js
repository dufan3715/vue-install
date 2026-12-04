/**
 * @file 功能模块集合入口
 * @description
 * 管理并调度所有可选的功能特性（Router、Pinia、i18n、Theme、Axios、JSX、CSS 预处理器等），
 * 提供独立特性安装、已存在目录检测、冲突确认及环境校验功能。
 */

import { confirm, select } from '@inquirer/prompts'
import chalk from 'chalk'
import fs from 'fs-extra'
import { pastel } from 'gradient-string'
import path from 'path'
import { appendSkillIndex, installSkillDoc } from '../../utils/agentDocs.js'

/**
 * 可用的功能模块列表
 * @type {Array<{name: string, value: string, description: string, dirPath: string|null, hasOptions?: boolean}>}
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
    name: '🧩 Pro 高级组件 (ProForm/ProTable)',
    value: 'pro-components',
    description: '按已安装 UI 库补装对应 @qin-ui/*-pro 高级组件',
    dirPath: null,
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
    dirPath: 'src/utils/request',
  },
  {
    name: '⚛️  JSX 支持',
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
  } catch (_error) {
    return {
      valid: false,
      message: '无法读取 package.json 文件',
    }
  }

  return { valid: true }
}

/**
 * 检测功能目录/文件是否已存在
 * @param {string} featureValue - 功能标识
 * @param {string} targetDir - 目标目录
 * @returns {{ exists: boolean, dirPath?: string }}
 */
export function checkFeatureDir(featureValue, targetDir) {
  const feature = features.find((f) => f.value === featureValue)
  if (!feature) {
    return { exists: false }
  }

  // 兼容 axios 的目录与单文件形式
  if (featureValue === 'axios') {
    const requestDir = path.join(targetDir, 'src/utils/request')
    const requestFile = path.join(targetDir, 'src/utils/request.ts')
    if (fs.existsSync(requestDir)) {
      return { exists: true, dirPath: 'src/utils/request' }
    }
    if (fs.existsSync(requestFile)) {
      return { exists: true, dirPath: 'src/utils/request.ts' }
    }
    return { exists: false }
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
 * 检测目标项目当前使用的 Linter 方案
 * vue-router 等功能在 eslint 项目中需要注入 definePage globals 等 lint 集成，
 * 独立安装路径此前 options 恒为空导致这些集成永远失效
 * @param {string} targetDir - 目标目录
 * @returns {'eslint'|'oxc'}
 */
export function detectProjectLinter(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  if (fs.existsSync(packageJsonPath)) {
    try {
      const packageJson = fs.readJsonSync(packageJsonPath)
      const devDeps = packageJson.devDependencies || {}
      if (devDeps.eslint) return 'eslint'
      if (devDeps.oxlint) return 'oxc'
    } catch {
      // 读取失败按默认处理
    }
  }
  // 退而求其次：探测配置文件（依赖可能尚未安装）
  if (fs.existsSync(path.join(targetDir, 'eslint.config.ts'))) return 'eslint'
  if (fs.existsSync(path.join(targetDir, 'eslint.config.js'))) return 'eslint'
  return 'oxc'
}

/**
 * 安装功能模块的共享执行流程（检测 → 冲突确认 → 删除 → 执行 → 提示）
 * 统一的功能执行入口，供独立调用与批量调度共用
 * @param {string} featureValue - 功能标识
 * @param {string} targetDir - 目标项目目录
 * @param {object} [ui] - chalk 实例（调用方已具备）
 */
async function runFeatureInstall(featureValue, targetDir, { log } = {}) {
  const say = log || console.log

  const detection = detectVueProject(targetDir)
  if (!detection.valid) {
    say(chalk.green('│'))
    say(`${chalk.green('└')} ${chalk.red(`✖ ${detection.message}`)}`)
    say()
    say(chalk.yellow('  请在 Vue 项目根目录下运行此命令'))
    process.exit(1)
  }

  say(chalk.green('◇'), chalk.green('检测到 Vue 项目'))
  say(chalk.green('│'))

  const dirCheck = checkFeatureDir(featureValue, targetDir)
  let backupPath = null

  if (dirCheck.exists) {
    say(`${chalk.green('│')} ${chalk.yellow(`⚠ 检测到 ${dirCheck.dirPath} 已存在`)}`)

    const shouldReplace = await confirm({
      message: chalk.green('是否替换现有文件/目录？'),
      default: false,
      theme: {
        prefix: chalk.green('◆'),
      },
    })

    if (!shouldReplace) {
      say(chalk.green('│'))
      say(`${chalk.green('└')} ${chalk.blue('操作已取消')}`)
      process.exit(0)
    }

    if (dirCheck.dirPath) {
      // 替换前备份到临时目录：安装失败时回滚恢复原文件
      const originPath = path.join(targetDir, dirCheck.dirPath)
      backupPath = path.join(
        targetDir,
        `.vue-install-backup-${dirCheck.dirPath.replace(/[\\/]/g, '-')}-${Date.now()}`,
      )
      fs.moveSync(originPath, backupPath)
    }
  }

  // 探测项目 linter，恢复独立安装路径的 eslint 集成能力
  const options = { linter: detectProjectLinter(targetDir) }

  say(chalk.green('│'))
  say(`${chalk.green('└')} ${chalk.blue('正在安装功能模块...')}`)
  say()

  try {
    const featureModule = await import(`./${featureValue}/index.js`)
    await featureModule.featureHandler(true, targetDir, options)
  } catch (error) {
    // 安装失败：清理 handler 已复制的半成品文件后恢复用户原有文件
    if (backupPath && dirCheck.dirPath) {
      fs.removeSync(path.join(targetDir, dirCheck.dirPath))
      fs.moveSync(backupPath, path.join(targetDir, dirCheck.dirPath))
    }
    throw error
  }

  // 安装成功后清理备份
  if (backupPath) {
    fs.removeSync(backupPath)
  }

  // 安装成功后落 AI 文档（.agents/skills/<feature>/SKILL.md）并追加已有 AGENTS.md 的索引
  installSkillDoc(targetDir, featureValue)
  appendSkillIndex(targetDir, featureValue)

  say()
  say(chalk.green('✅ 功能模块安装完成！'))
  say()
  say(chalk.yellow('请运行以下命令安装新依赖：'))
  say(chalk.whiteBright('   pnpm install'))
  say()
}

/**
 * 执行功能模块（供 install.js 直接调用）
 * @param {string} featureValue - 功能标识
 * @param {string} [customTargetDir] - 目标项目目录
 */
export async function executeFeature(featureValue, customTargetDir) {
  await runFeatureInstall(featureValue, customTargetDir || process.cwd())
}

export default async () => {
  const targetDir = process.cwd()

  // 显示界面
  console.clear()
  console.log(chalk.green('┌ ') + pastel('添加Vue功能模块'))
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

    await runFeatureInstall(choice, targetDir)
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
