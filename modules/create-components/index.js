import chalk from 'chalk'
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * 模块信息（二级节点）
 * 注意：UI 相关组件已迁移到 create-ui 模块下
 * 此模块用于通用组件（不依赖特定 UI 库）
 */
export const moduleInfo = {
  name: '🧱 Components',
  value: 'create-components',
}

/**
 * 动态扫描子目录并加载功能信息
 * @returns {Promise<Array>} 功能列表
 */
export async function loadFeatures() {
  const features = []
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
        if (mod.featureInfo) {
          features.push(mod.featureInfo)
        }
      } catch (err) {
        // 忽略加载失败的模块
        console.warn(chalk.yellow(`警告: 无法加载模块 ${entry.name}: ${err.message}`))
      }
    }
  }

  return features
}

/**
 * 执行功能
 * @param {string} featureValue - 功能标识
 */
export async function executeFeature(featureValue) {
  const indexPath = path.join(__dirname, featureValue, 'index.js')
  if (fs.existsSync(indexPath)) {
    const mod = await import(`./${featureValue}/index.js`)
    if (mod.featureHandler) {
      console.log()
      console.log(chalk.yellow('⚠️ 此功能需要通过 create-app 流程使用'))
      console.log(chalk.dim(`   功能: ${featureValue}`))
      console.log()
    } else {
      console.log()
      console.log(chalk.yellow('⚠️ 此功能正在开发中...'))
      console.log(chalk.dim(`   选择的功能: ${featureValue}`))
      console.log()
    }
  } else {
    console.log()
    console.log(chalk.red(`✖ 未找到功能: ${featureValue}`))
    console.log()
  }
}

export default async () => {
  console.clear()
  console.log(chalk.green('┌ ') + chalk.blue('🧱 创建组件'))
  console.log(chalk.green('│'))
  console.log(chalk.green('◇') + ' 通用组件模块')
  console.log(chalk.green('│'))
  console.log(chalk.dim('  注意：UI 相关组件已迁移到各 UI 库模块下'))
  console.log(chalk.dim('  请通过 create-app 流程选择 UI 库后安装对应组件'))
  console.log(`${chalk.green('└')} ${chalk.dim('此模块用于不依赖特定 UI 库的通用组件')}`)
}
