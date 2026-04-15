import { confirm } from '@inquirer/prompts'
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * 组件信息
 */
export const featureInfo = {
  name: 'MaskText 文本脱敏',
  value: 'mask-text',
  description: '创建文本脱敏组件',
}

/**
 * MaskText 组件处理器
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(targetDir) {
  const targetComponentDir = path.join(targetDir, 'src/components/MaskText')
  const targetFilePath = path.join(targetComponentDir, 'index.vue')
  const sourceFilePath = path.join(__dirname, 'index.vue')

  if (fs.existsSync(targetFilePath)) {
    const shouldReplace = await confirm({
      message: '检测到 src/components/MaskText/index.vue 已存在，是否覆盖？',
      default: false,
    })

    if (!shouldReplace) {
      return
    }
  }

  fs.ensureDirSync(targetComponentDir)
  fs.copySync(sourceFilePath, targetFilePath)
}

export default featureHandler
