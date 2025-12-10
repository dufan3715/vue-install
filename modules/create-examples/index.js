import chalk from 'chalk'
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const templatesDir = path.join(__dirname, 'templates')

/**
 * 模块信息（二级节点）
 */
export const moduleInfo = {
  name: '📄 Examples',
  value: 'create-examples',
}

/**
 * 动态扫描 templates 子目录并加载功能信息
 * @returns {Promise<Array>} 功能列表
 */
export async function loadFeatures() {
  const features = []

  if (!fs.existsSync(templatesDir)) {
    return features
  }

  const entries = fs.readdirSync(templatesDir, { withFileTypes: true })

  for (const entry of entries) {
    // 跳过非目录和特殊目录
    if (!entry.isDirectory() || entry.name === 'node_modules' || entry.name.startsWith('.')) {
      continue
    }

    const indexPath = path.join(templatesDir, entry.name, 'index.js')
    if (fs.existsSync(indexPath)) {
      try {
        const mod = await import(`./templates/${entry.name}/index.js`)
        if (mod.featureInfo) {
          features.push(mod.featureInfo)
        }
      } catch (err) {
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
  const indexPath = path.join(templatesDir, featureValue, 'index.js')
  if (fs.existsSync(indexPath)) {
    const mod = await import(`./templates/${featureValue}/index.js`)
    if (mod.featureHandler) {
      await mod.featureHandler(process.cwd())
    } else if (mod.default) {
      await mod.default(process.cwd())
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
  console.log(chalk.green('┌ ') + chalk.blue('📄 创建示例页面'))
  console.log(chalk.green('│'))
  console.log(chalk.green('◇') + ' 在当前Vue项目中创建示例页面')
  console.log(chalk.green('│'))
  const features = await loadFeatures()
  if (features.length === 0) {
    console.log(chalk.yellow('⚠️ 暂无可用的示例'))
    console.log(`${chalk.green('└')} ${chalk.dim('请先在 templates/ 目录下添加示例模块')}`)
  } else {
    console.log(chalk.green('◇') + ` 可用的示例: ${features.map((f) => f.name).join(', ')}`)
    console.log(`${chalk.green('└')} ${chalk.dim('请通过菜单选择具体功能')}`)
  }
}
