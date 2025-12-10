import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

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
  const targetComponentDir = path.join(targetDir, 'src/components/ThemeSwitcher')

  // 复制当前目录下的 .vue 文件
  fs.ensureDirSync(targetComponentDir)
  const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.vue'))
  for (const file of files) {
    fs.copySync(path.join(__dirname, file), path.join(targetComponentDir, file))
  }
}

export default featureHandler

