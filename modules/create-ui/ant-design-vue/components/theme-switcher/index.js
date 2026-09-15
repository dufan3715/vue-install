import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { requireComponentDeps } from '../../../index.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * 组件信息
 */
export const featureInfo = {
  name: 'ThemeSwitcher 主题切换',
  value: 'theme-switcher',
  description: '创建明暗主题切换组件',
}

/**
 * ThemeSwitcher 组件处理器
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(targetDir) {
  // 组件依赖 antdv 系按钮与 @/theme 模块，缺失时明确报错而非静默复制
  requireComponentDeps(targetDir, {
    packagesAny: ['ant-design-vue', 'antdv-next'],
    featureDirs: ['src/theme'],
  })

  const targetComponentDir = path.join(targetDir, 'src/components/ThemeSwitcher')

  // 复制当前目录下的 .vue 文件
  fs.ensureDirSync(targetComponentDir)
  const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.vue'))
  for (const file of files) {
    fs.copySync(path.join(__dirname, file), path.join(targetComponentDir, file))
  }
}

export default featureHandler
