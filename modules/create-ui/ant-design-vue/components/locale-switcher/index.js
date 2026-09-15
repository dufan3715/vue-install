import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { requireComponentDeps } from '../../../index.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * 组件信息
 */
export const featureInfo = {
  name: 'LocaleSwitcher 语言切换',
  value: 'locale-switcher',
  description: '创建多语言切换下拉组件',
}

/**
 * LocaleSwitcher 组件处理器
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(targetDir) {
  // 组件依赖 antdv 系下拉与 @/i18n 模块，缺失时明确报错而非静默复制
  requireComponentDeps(targetDir, {
    packagesAny: ['ant-design-vue', 'antdv-next'],
    featureDirs: ['src/i18n'],
  })

  const targetComponentDir = path.join(targetDir, 'src/components/LocaleSwitcher')

  // 复制当前目录下的 .vue 文件
  fs.ensureDirSync(targetComponentDir)
  const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.vue'))
  for (const file of files) {
    fs.copySync(path.join(__dirname, file), path.join(targetComponentDir, file))
  }
}

export default featureHandler
