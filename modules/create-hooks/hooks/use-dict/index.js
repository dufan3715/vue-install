import { confirm } from '@inquirer/prompts'
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Hook 信息
 */
export const featureInfo = {
  name: 'useDict 字典Hook',
  value: 'use-dict',
  description: '创建字典查询 Hook（含 getOption/getLabel）',
}

/**
 * useDict Hook 处理器
 * @param {string} targetDir - 目标项目目录
 */
export async function featureHandler(targetDir) {
  const targetHooksDir = path.join(targetDir, 'src/hooks')
  const targetFilePath = path.join(targetHooksDir, 'useDict.ts')
  const sourceFilePath = path.join(__dirname, 'useDict.ts')

  if (fs.existsSync(targetFilePath)) {
    const shouldReplace = await confirm({
      message: '检测到 src/hooks/useDict.ts 已存在，是否覆盖？',
      default: false,
    })

    if (!shouldReplace) {
      return
    }
  }

  fs.ensureDirSync(targetHooksDir)
  fs.copySync(sourceFilePath, targetFilePath)
}

export default featureHandler
