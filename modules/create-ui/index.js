import chalk from 'chalk'
import { select } from '@inquirer/prompts'
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { installSkillDoc } from '../../utils/agentDocs.js'
import { rewriteAntdvImportsForAntdvNext } from '../../utils/antdvNextAdapter.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** UI 库展示顺序：antdv-next 系优先 */
const LIBRARY_ORDER = ['antdv-next', 'antdv-next-mobile', 'ant-design-vue', 'element-plus', 'vant']

/** 组件模板复用关系：antdv-next 复用 ant-design-vue 模板并做包名改写 */
const COMPONENT_LIBRARY_ALIASES = {
  'antdv-next': 'ant-design-vue',
}

/**
 * 解析组件模板实际所属的 UI 库
 * @param {string} libraryName - 用户选择的 UI 库
 * @returns {string} 实际模板目录对应的 UI 库
 */
function resolveComponentLibrary(libraryName) {
  return COMPONENT_LIBRARY_ALIASES[libraryName] || libraryName
}

/**
 * 模块信息
 */
export const moduleInfo = {
  name: '🎨 UI Libraries',
  value: 'create-ui',
}

/**
 * 动态扫描子目录并加载 UI 库信息
 * @returns {Promise<Array>} UI 库列表
 */
export async function loadUILibraries() {
  const libraries = []
  const entries = fs.readdirSync(__dirname, { withFileTypes: true })

  for (const entry of entries) {
    // 跳过非目录和特殊目录
    if (!entry.isDirectory() || entry.name === 'node_modules' || entry.name.startsWith('.')) {
      continue
    }

    const indexPath = path.join(__dirname, entry.name, 'index.js')
    if (fs.existsSync(indexPath)) {
      try {
        const mod = await import(`./${entry.name}/index.js`)
        if (mod.libraryInfo) {
          libraries.push({
            ...mod.libraryInfo,
            value: entry.name,
          })
        }
      } catch (err) {
        console.warn(chalk.yellow(`警告: 无法加载 UI 库模块 ${entry.name}: ${err.message}`))
      }
    }
  }

  return libraries.sort((a, b) => {
    const aIndex = LIBRARY_ORDER.indexOf(a.value)
    const bIndex = LIBRARY_ORDER.indexOf(b.value)
    return (
      (aIndex === -1 ? LIBRARY_ORDER.length : aIndex) -
      (bIndex === -1 ? LIBRARY_ORDER.length : bIndex)
    )
  })
}

/**
 * 获取 UI 库处理器
 * @param {string} libraryName - UI 库名称
 * @returns {Promise<Function|null>} 处理器函数
 */
export async function getUILibraryHandler(libraryName) {
  const indexPath = path.join(__dirname, libraryName, 'index.js')
  if (fs.existsSync(indexPath)) {
    try {
      const mod = await import(`./${libraryName}/index.js`)
      return mod.featureHandler || mod.default
    } catch (err) {
      console.warn(chalk.yellow(`警告: 无法加载 UI 库处理器 ${libraryName}: ${err.message}`))
    }
  }
  return null
}

/**
 * 获取 UI 库的组件目录路径
 * @param {string} libraryName - UI 库名称
 * @param {string} componentName - 组件名称
 * @returns {string} 组件目录路径
 */
export function getComponentPath(libraryName, componentName) {
  return path.join(__dirname, libraryName, 'components', componentName)
}

/**
 * 检查 UI 库是否支持某个组件
 * @param {string} libraryName - UI 库名称
 * @param {string} componentName - 组件名称
 * @returns {boolean}
 */
export function hasComponent(libraryName, componentName) {
  const componentPath = getComponentPath(resolveComponentLibrary(libraryName), componentName)
  return fs.existsSync(componentPath)
}

/**
 * 加载 UI 库下的组件列表
 * @param {string} libraryName - UI 库名称
 * @returns {Promise<Array>} 组件列表
 */
export async function loadUIComponents(libraryName) {
  const components = []
  const sourceLibrary = resolveComponentLibrary(libraryName)
  const componentsDir = path.join(__dirname, sourceLibrary, 'components')

  if (!fs.existsSync(componentsDir)) {
    return components
  }

  const entries = fs.readdirSync(componentsDir, { withFileTypes: true })

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) {
      continue
    }

    const indexPath = path.join(componentsDir, entry.name, 'index.js')
    if (fs.existsSync(indexPath)) {
      try {
        const mod = await import(`./${sourceLibrary}/components/${entry.name}/index.js`)
        if (mod.featureInfo) {
          components.push({
            ...mod.featureInfo,
            value: entry.name,
          })
        }
      } catch (_err) {
        // 组件没有 index.js 或 featureInfo，使用目录名作为默认信息
        components.push({
          name: entry.name,
          value: entry.name,
          description: `${entry.name} 组件`,
        })
      }
    } else {
      // 没有 index.js，使用目录名
      components.push({
        name: entry.name,
        value: entry.name,
        description: `${entry.name} 组件`,
      })
    }
  }

  return components
}

/**
 * 获取组件处理器
 * @param {string} libraryName - UI 库名称
 * @param {string} componentName - 组件名称
 * @returns {Promise<Function|null>} 处理器函数
 */
export async function getComponentHandler(libraryName, componentName) {
  const sourceLibrary = resolveComponentLibrary(libraryName)
  const indexPath = path.join(__dirname, sourceLibrary, 'components', componentName, 'index.js')
  if (!fs.existsSync(indexPath)) return null

  try {
    const mod = await import(`./${sourceLibrary}/components/${componentName}/index.js`)
    const handler = mod.featureHandler || mod.default
    if (!handler) return null

    // antdv-next 复用 antd 模板：安装后统一改写包引用
    if (sourceLibrary !== libraryName) {
      return async (targetDir) => {
        await handler(targetDir)
        rewriteAntdvImportsForAntdvNext(path.join(targetDir, 'src'))
      }
    }

    return handler
  } catch (err) {
    console.warn(chalk.yellow(`警告: 无法加载组件处理器 ${componentName}: ${err.message}`))
    return null
  }
}

/**
 * 校验组件安装的前置依赖，缺失时抛出带指引的明确错误
 * （原先静默复制会导致组件内 import 无法解析、生成项目编译失败）
 * @param {string} targetDir - 目标项目目录
 * @param {object} requirement - 依赖要求
 * @param {string[]} [requirement.packagesAny] - 必需的 npm 包（安装其中任意一个即可）
 * @param {string[]} [requirement.featureDirs] - 必需的功能目录（如 src/theme）
 */
export function requireComponentDeps(targetDir, { packagesAny = [], featureDirs = [] } = {}) {
  const missing = []

  if (packagesAny.length > 0) {
    const packageJsonPath = path.join(targetDir, 'package.json')
    if (fs.existsSync(packageJsonPath)) {
      const packageJson = fs.readJsonSync(packageJsonPath)
      const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }
      if (!packagesAny.some((name) => deps[name])) {
        missing.push(`npm 包（${packagesAny.join(' 或 ')}）`)
      }
    }
  }

  for (const dir of featureDirs) {
    if (!fs.existsSync(path.join(targetDir, dir))) {
      missing.push(`功能目录 ${dir}`)
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `无法安装组件：缺少依赖 ${missing.join('、')}。请先通过 create-app 勾选或功能菜单安装对应功能后重试`,
    )
  }
}

/**
 * 解析独立安装的目标目录（monorepo 场景提示选择具体子应用，单应用直接返回当前目录）
 * @returns {Promise<string>} 目标项目目录
 */
async function resolveInstallTargetDir() {
  const cwd = process.cwd()
  const workspaceFile = path.join(cwd, 'pnpm-workspace.yaml')
  const appsDir = path.join(cwd, 'apps')

  if (!fs.existsSync(workspaceFile) || !fs.existsSync(appsDir)) {
    return cwd
  }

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

  console.log(chalk.yellow('⚠ 检测到当前目录是 Monorepo 根目录，UI 库应安装到具体子应用'))
  return select({
    message: chalk.green('请选择要安装到的子应用：'),
    choices: [
      ...apps.map((app) => ({ name: `apps/${app}`, value: path.join(appsDir, app) })),
      { name: '当前目录（不推荐）', value: cwd },
    ],
    theme: { prefix: chalk.green('◆') },
  })
}

/**
 * 执行 UI 库安装
 * @param {string} libraryName - UI 库名称
 * @param {string} [customTargetDir] - 目标项目目录
 */
export async function executeUILibrary(libraryName, customTargetDir) {
  const targetDir = customTargetDir || (await resolveInstallTargetDir())
  const handler = await getUILibraryHandler(libraryName)
  if (handler) {
    await handler(true, targetDir)
    console.log(chalk.green(`✅ ${libraryName} 安装配置完成`))
  } else {
    console.log(chalk.red(`✖ 未找到 UI 库: ${libraryName}`))
  }
}

/**
 * 执行组件安装
 * @param {string} libraryName - UI 库名称
 * @param {string} componentName - 组件名称
 * @param {string} [customTargetDir] - 目标项目目录
 */
export async function executeComponent(libraryName, componentName, customTargetDir) {
  const targetDir = customTargetDir || (await resolveInstallTargetDir())
  const handler = await getComponentHandler(libraryName, componentName)
  if (handler) {
    await handler(targetDir)
    // Layout 组件附带 AI 文档（.agents/skills/ui-layout/SKILL.md）
    if (componentName === 'layout') {
      installSkillDoc(targetDir, 'ui-layout')
    }
    console.log(chalk.green(`✅ ${componentName} 组件安装完成`))
  } else {
    // 没有处理器，直接复制组件文件
    // 仅复制 .vue 模板文件，排除组件自身的 index.js 处理器等 CLI 内部文件
    const componentPath = getComponentPath(libraryName, componentName)
    if (fs.existsSync(componentPath)) {
      const destDir = path.join(targetDir, 'src/components', componentName)
      fs.ensureDirSync(destDir)
      const vueFiles = fs.readdirSync(componentPath).filter((f) => f.endsWith('.vue'))
      for (const file of vueFiles) {
        fs.copySync(path.join(componentPath, file), path.join(destDir, file))
      }
      console.log(chalk.green(`✅ ${componentName} 组件已复制到 src/components/${componentName}`))
    } else {
      console.log(chalk.red(`✖ 未找到组件: ${componentName}`))
    }
  }
}

export default async () => {
  console.clear()
  console.log(chalk.green('┌ ') + chalk.blue('🎨 UI 组件库'))
  console.log(chalk.green('│'))
  const libraries = await loadUILibraries()
  if (libraries.length === 0) {
    console.log(chalk.yellow('⚠️ 暂无可用的 UI 库'))
  } else {
    console.log(chalk.green('◇') + ` 可用的 UI 库: ${libraries.map((l) => l.name).join(', ')}`)
  }
  console.log(`${chalk.green('└')} ${chalk.dim('请通过 create-app 流程选择 UI 库')}`)
}
