import chalk from 'chalk'
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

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

  return libraries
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
  const componentPath = getComponentPath(libraryName, componentName)
  return fs.existsSync(componentPath)
}

/**
 * 加载 UI 库下的组件列表
 * @param {string} libraryName - UI 库名称
 * @returns {Promise<Array>} 组件列表
 */
export async function loadUIComponents(libraryName) {
  const components = []
  const componentsDir = path.join(__dirname, libraryName, 'components')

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
        const mod = await import(`./${libraryName}/components/${entry.name}/index.js`)
        if (mod.featureInfo) {
          components.push({
            ...mod.featureInfo,
            value: entry.name,
          })
        }
      } catch (err) {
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
  const indexPath = path.join(__dirname, libraryName, 'components', componentName, 'index.js')
  if (fs.existsSync(indexPath)) {
    try {
      const mod = await import(`./${libraryName}/components/${componentName}/index.js`)
      return mod.featureHandler || mod.default
    } catch (err) {
      console.warn(chalk.yellow(`警告: 无法加载组件处理器 ${componentName}: ${err.message}`))
    }
  }
  return null
}

/**
 * 执行 UI 库安装
 * @param {string} libraryName - UI 库名称
 */
export async function executeUILibrary(libraryName) {
  const handler = await getUILibraryHandler(libraryName)
  if (handler) {
    await handler(true, process.cwd())
    console.log(chalk.green(`✅ ${libraryName} 安装配置完成`))
  } else {
    console.log(chalk.red(`✖ 未找到 UI 库: ${libraryName}`))
  }
}

/**
 * 执行组件安装
 * @param {string} libraryName - UI 库名称
 * @param {string} componentName - 组件名称
 */
export async function executeComponent(libraryName, componentName) {
  const handler = await getComponentHandler(libraryName, componentName)
  if (handler) {
    await handler(process.cwd())
    console.log(chalk.green(`✅ ${componentName} 组件安装完成`))
  } else {
    // 没有处理器，直接复制组件文件
    const componentPath = getComponentPath(libraryName, componentName)
    if (fs.existsSync(componentPath)) {
      const targetDir = path.join(process.cwd(), 'src/components', componentName)
      fs.ensureDirSync(targetDir)
      fs.copySync(componentPath, targetDir)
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

