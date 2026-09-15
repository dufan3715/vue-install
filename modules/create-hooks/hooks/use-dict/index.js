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
 * 生成 @/api/config 最小占位实现
 * useDict 硬依赖 getDictList，缺失该模块时项目无法编译
 * @param {string} targetDir - 目标项目目录
 */
function ensureDictApiConfig(targetDir) {
  const apiDir = path.join(targetDir, 'src/api')
  const apiConfigPath = path.join(apiDir, 'config.ts')

  if (fs.existsSync(apiConfigPath)) return

  const hasRequest =
    fs.existsSync(path.join(targetDir, 'src/utils/request/index.ts')) ||
    fs.existsSync(path.join(targetDir, 'src/utils/request.ts'))

  const template = hasRequest
    ? `/**
 * @file 数据字典接口 API（占位实现）
 * @description 由 use-dict Hook 安装器自动生成，请按实际后端接口替换。
 */

import request from '@/utils/request'

export interface DictItem {
  name: string
  data: Array<{ label: string; value: string | number; [key: string]: any }>
}

export interface DictResponse {
  code: number
  data: DictItem[]
  message: string
}

/**
 * 批量获取字典列表
 * @param params - { keys: 'gender,orderStatus' } 逗号分隔的字典 Key
 */
export const getDictList = (params: { keys: string }): Promise<DictResponse> => {
  return request.get('/dict/list', { params })
}
`
    : `/**
 * @file 数据字典接口 API（占位实现）
 * @description 由 use-dict Hook 安装器自动生成，当前项目未集成 Axios 请求封装，提供本地 Mock 占位。
 */

export interface DictItem {
  name: string
  data: Array<{ label: string; value: string | number; [key: string]: any }>
}

export interface DictResponse {
  code: number
  data: DictItem[]
  message: string
}

/**
 * 批量获取字典列表（本地 Mock 占位）
 * @param params - { keys: 'gender,orderStatus' } 逗号分隔的字典 Key
 */
export const getDictList = async (_params: { keys: string }): Promise<DictResponse> => {
  return {
    code: 0,
    data: [],
    message: 'success',
  }
}
`

  fs.ensureDirSync(apiDir)
  fs.writeFileSync(apiConfigPath, template)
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

  // useDict 依赖 @/api/config 的 getDictList，缺失时注入最小占位实现
  ensureDictApiConfig(targetDir)
}

export default featureHandler
