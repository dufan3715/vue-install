/**
 * @file 单独选择功能时的前置环境检查、依赖拦截与变更影响二次确认
 * @description
 * 统一拦截非 Vue 项目环境与缺失前置依赖的非法安装，
 * 打印直观的变更影响预览（新建文件、修改配置、引入依赖），
 * 并提供交互式二次确认。
 */

import { confirm, select } from '@inquirer/prompts'
import chalk from 'chalk'
import fs from 'fs-extra'
import path from 'path'
import { getFeatureManifest } from './featureManifest.js'
import { displayWidth } from './gridSelect.js'

/**
 * 检测当前目录是否为有效的 Vue 3 + Vite 项目
 * @param {string} targetDir - 目标目录
 * @returns {{ valid: boolean, message?: string, hint?: string }}
 */
export function checkProjectEnvironment(targetDir) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  const viteConfigTsPath = path.join(targetDir, 'vite.config.ts')
  const viteConfigJsPath = path.join(targetDir, 'vite.config.js')

  if (!fs.existsSync(packageJsonPath)) {
    return {
      valid: false,
      message: '未在当前目录找到 package.json',
      hint: '请确保在 Vue 项目根目录下运行，或通过首页【📦 项目创建】创建新项目。',
    }
  }

  if (!fs.existsSync(viteConfigTsPath) && !fs.existsSync(viteConfigJsPath)) {
    return {
      valid: false,
      message: '未在当前目录找到 vite.config.ts 或 vite.config.js',
      hint: '本工具集基于 Vite 工程体系构建，请在 Vite 项目根目录下运行。',
    }
  }

  try {
    const packageJson = fs.readJsonSync(packageJsonPath)
    const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }
    if (!deps.vue) {
      return {
        valid: false,
        message: 'package.json 中未检测到 vue 依赖',
        hint: '此功能仅支持安装到 Vue 3 项目中。',
      }
    }
  } catch (_error) {
    return {
      valid: false,
      message: '无法正确解析 package.json 文件',
      hint: '请检查 package.json 语法格式是否正确。',
    }
  }

  return { valid: true }
}

/**
 * 校验特定功能的前置依赖要求（npm 包、前置目录等）
 * @param {string} targetDir - 目标项目目录
 * @param {object} [requires] - 前置要求
 * @returns {{ satisfied: boolean, missing: string[], hint?: string }}
 */
export function checkFeatureRequirements(targetDir, requires = {}) {
  const missing = []
  let packageJsonDeps = {}

  const packageJsonPath = path.join(targetDir, 'package.json')
  if (fs.existsSync(packageJsonPath)) {
    try {
      const packageJson = fs.readJsonSync(packageJsonPath)
      packageJsonDeps = { ...packageJson.dependencies, ...packageJson.devDependencies }
    } catch {
      // 忽略读取错误
    }
  }

  // 1. 检查 packagesAny（多选一依赖）
  if (Array.isArray(requires.packagesAny) && requires.packagesAny.length > 0) {
    const hasAny = requires.packagesAny.some((pkg) => Boolean(packageJsonDeps[pkg]))
    if (!hasAny) {
      missing.push(`npm 包（${requires.packagesAny.join(' 或 ')}）`)
    }
  }

  // 2. 检查 packagesAll（全部必需依赖）
  if (Array.isArray(requires.packagesAll) && requires.packagesAll.length > 0) {
    for (const pkg of requires.packagesAll) {
      if (!packageJsonDeps[pkg]) {
        missing.push(`npm 包（${pkg}）`)
      }
    }
  }

  // 3. 检查 featureDirs（必需的功能目录）
  if (Array.isArray(requires.featureDirs) && requires.featureDirs.length > 0) {
    for (const dir of requires.featureDirs) {
      if (!fs.existsSync(path.join(targetDir, dir))) {
        missing.push(`功能模块目录（${dir}）`)
      }
    }
  }

  if (missing.length > 0) {
    return {
      satisfied: false,
      missing,
      hint: '请先在菜单中选择并安装对应的前置功能或依赖包，然后再重试安装此项。',
    }
  }

  return { satisfied: true, missing: [] }
}

/**
 * 解析目标项目目录（支持单应用或 Monorepo 子应用选择）
 * @param {string} [cwd=process.cwd()] - 当前执行目录
 * @returns {Promise<string>} 目标目录
 */
export async function resolveTargetProjectDir(cwd = process.cwd()) {
  const workspaceFile = path.join(cwd, 'pnpm-workspace.yaml')
  const appsDir = path.join(cwd, 'apps')

  if (!fs.existsSync(workspaceFile) || !fs.existsSync(appsDir)) {
    return cwd
  }

  try {
    const apps = fs
      .readdirSync(appsDir, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isDirectory() &&
          !entry.name.startsWith('.') &&
          fs.existsSync(path.join(appsDir, entry.name, 'package.json')),
      )
      .map((entry) => entry.name)

    if (apps.length === 0) {
      return cwd
    }

    console.log(chalk.yellow('⚠ 检测到当前目录是 Monorepo 根目录，请指定功能安装的目标子应用：'))
    return await select({
      message: chalk.green('请选择要安装到的子应用：'),
      choices: [
        ...apps.map((app) => ({ name: `apps/${app}`, value: path.join(appsDir, app) })),
        { name: '当前根目录（不推荐）', value: cwd },
      ],
      theme: { prefix: chalk.green('◆') },
    })
  } catch {
    return cwd
  }
}

/**
 * 格式化输出带有完整闭合边框（左、右、上、下、分支）的终端卡片
 * @param {object} options - 配置
 * @param {Function} options.borderColor - chalk 颜色函数
 * @param {Array<{ type: 'line'|'divider'|'empty', text?: string }>} options.rows - 行数据
 * @param {number} [options.minWidth=64] - 最小内容宽度
 * @returns {string} 格式化后的多行文本
 */
export function formatCardBox({ borderColor, rows = [], minWidth = 64 }) {
  const lineRows = rows.filter((r) => r.type === 'line')
  const maxW = Math.max(minWidth, ...lineRows.map((r) => displayWidth(r.text || '')))
  const out = []

  // 顶部边框
  out.push(borderColor(`┌${'─'.repeat(maxW + 2)}┐`))

  for (const row of rows) {
    if (row.type === 'divider') {
      out.push(borderColor(`├${'─'.repeat(maxW + 2)}┤`))
    } else if (row.type === 'empty') {
      out.push(borderColor('│') + ' '.repeat(maxW + 2) + borderColor('│'))
    } else if (row.type === 'line') {
      const text = row.text || ''
      const w = displayWidth(text)
      const pad = Math.max(0, maxW - w)
      out.push(`${borderColor('│')} ${text}${' '.repeat(pad)} ${borderColor('│')}`)
    }
  }

  // 底部边框
  out.push(borderColor(`└${'─'.repeat(maxW + 2)}┘`))
  return out.join('\n')
}

/**
 * 打印变更影响预览卡片
 * @param {object} manifest - 功能元数据
 * @param {string} targetDir - 目标项目目录
 */
export function printImpactPreview(manifest, targetDir) {
  const relTargetDir = path.relative(process.cwd(), targetDir) || '.'
  const targetDisplay = relTargetDir === '.' ? '当前项目根目录' : relTargetDir

  const rows = [
    { type: 'line', text: chalk.bold.whiteBright('📋 即将安装的功能变更影响预览') },
    { type: 'divider' },
    { type: 'line', text: `${chalk.bold('功能名称:')} ${chalk.greenBright(manifest.name)}` },
    { type: 'line', text: `${chalk.bold('功能说明:')} ${chalk.dim(manifest.description)}` },
    {
      type: 'line',
      text: `${chalk.bold('目标项目:')} ${chalk.yellow(targetDisplay)}`,
    },
  ]

  const creates = manifest.effects?.creates || []
  if (creates.length > 0) {
    rows.push({ type: 'empty' })
    rows.push({ type: 'line', text: chalk.bold.blueBright('📁 即将创建/新增:') })
    for (const item of creates) {
      rows.push({ type: 'line', text: `  ${chalk.green('+')} ${item}` })
    }
  }

  const modifies = manifest.effects?.modifies || []
  if (modifies.length > 0) {
    rows.push({ type: 'empty' })
    rows.push({ type: 'line', text: chalk.bold.yellowBright('⚙️  即将修改配置:') })
    for (const item of modifies) {
      rows.push({ type: 'line', text: `  ${chalk.yellow('~')} ${item}` })
    }
  }

  const dependencies = manifest.effects?.dependencies || []
  if (dependencies.length > 0) {
    rows.push({ type: 'empty' })
    rows.push({ type: 'line', text: chalk.bold.magentaBright('📦 依赖影响说明:') })
    for (const item of dependencies) {
      rows.push({ type: 'line', text: `  ${chalk.magenta('•')} ${item}` })
    }
  }

  if (manifest.effects?.notes) {
    rows.push({ type: 'empty' })
    rows.push({
      type: 'line',
      text: `${chalk.dim('💡 提示:')} ${chalk.dim(manifest.effects.notes)}`,
    })
  }

  console.log()
  console.log(formatCardBox({ borderColor: chalk.cyan, rows }))
  console.log()
}

/**
 * 打印拦截警告与指引信息
 * @param {string} title - 拦截原因标题
 * @param {string[]} [details] - 缺失项列表
 * @param {string} [hint] - 解决指引
 */
export function printBlockWarning(title, details = [], hint = '') {
  const rows = [{ type: 'line', text: chalk.bold.redBright(`✖ 无法安装此功能：${title}`) }]

  if (details.length > 0) {
    rows.push({ type: 'divider' })
    rows.push({ type: 'line', text: chalk.yellow('缺少以下必要条件：') })
    for (const item of details) {
      rows.push({ type: 'line', text: `  - ${chalk.whiteBright(item)}` })
    }
  }

  if (hint) {
    rows.push({ type: 'divider' })
    rows.push({ type: 'line', text: `${chalk.cyan('💡 建议:')} ${hint}` })
  }

  console.log()
  console.log(formatCardBox({ borderColor: chalk.red, rows }))
  console.log()
}

/**
 * 运行前置预检并请求二次确认
 * @param {string} choice - 用户选择项 (如 "feature:vue-router", "ui-comp:ant-design-vue:theme-switcher")
 * @param {object} [options] - 可选配置
 * @param {string} [options.cwd] - 根目录
 * @param {string} [options.targetDir] - 外部指定的目标目录（若有）
 * @param {Function} [options.promptConfirm] - 自定义确认函数（便于单元测试 Mock）
 * @returns {Promise<{ ok: boolean, targetDir?: string, reason?: string, manifest?: object }>}
 */
export async function runPreflightAndConfirm(choice, options = {}) {
  const cwd = options.cwd || process.cwd()
  const manifest = getFeatureManifest(choice)

  // 1. 解析目标工程目录
  const targetDir = options.targetDir || (await resolveTargetProjectDir(cwd))

  // 2. 检查 Vue 3 + Vite 基础环境
  const envCheck = checkProjectEnvironment(targetDir)
  if (!envCheck.valid) {
    printBlockWarning(envCheck.message, [], envCheck.hint)
    return { ok: false, reason: 'env_invalid', targetDir }
  }

  // 3. 检查功能特定前置依赖
  if (manifest?.requires) {
    const reqCheck = checkFeatureRequirements(targetDir, manifest.requires)
    if (!reqCheck.satisfied) {
      printBlockWarning('前置依赖未满足', reqCheck.missing, reqCheck.hint)
      return { ok: false, reason: 'deps_missing', targetDir, missing: reqCheck.missing }
    }
  }

  // 4. 打印影响预览
  if (manifest) {
    printImpactPreview(manifest, targetDir)
  }

  // 5. 交互式二次确认
  const promptFn = options.promptConfirm || confirm
  const isConfirmed = await promptFn({
    message: chalk.green('是否确认继续安装该功能？'),
    default: true,
    theme: {
      prefix: chalk.green('◆'),
    },
  })

  if (!isConfirmed) {
    console.log(chalk.green('│'))
    console.log(`${chalk.green('└')} ${chalk.blue('操作已取消')}`)
    console.log()
    return { ok: false, reason: 'user_cancelled', targetDir }
  }

  return { ok: true, targetDir, manifest }
}
