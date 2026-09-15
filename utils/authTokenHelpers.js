/**
 * @file authToken 模块解析工具
 * @description
 * vue-router / pinia / axios 三个功能均需探测项目中的 authToken 模块，
 * 此前各处硬编码 `.ts` 后缀，用户使用 .js 文件时会漏检并注入互不一致的 fallback。
 */

import fs from 'fs-extra'
import path from 'path'

const AUTH_TOKEN_EXTENSIONS = ['.ts', '.tsx', '.js', '.mjs']

/**
 * 解析目标项目中 authToken 模块的实际路径（支持多扩展名）
 * @param {string} targetDir - 目标项目目录
 * @returns {string|null} authToken 文件绝对路径，不存在时返回 null
 */
export function resolveAuthTokenModule(targetDir) {
  for (const ext of AUTH_TOKEN_EXTENSIONS) {
    const candidate = path.join(targetDir, `src/utils/authToken${ext}`)
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

/**
 * 检测 authToken 模块是否真实导出了指定函数
 * （先剥离注释内容，再正则匹配导出语句）
 * @param {string} targetDir - 目标项目目录
 * @param {string[]} exportNames - 需要检测的导出名
 * @returns {boolean} 全部导出存在时返回 true
 */
export function authTokenExports(targetDir, exportNames) {
  const tokenPath = resolveAuthTokenModule(targetDir)
  if (!tokenPath) return false

  // 剥离块注释与单行注释，按纯有效代码匹配
  const content = fs
    .readFileSync(tokenPath, 'utf-8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')

  return exportNames.every((name) => {
    // 1. 声明式导出：export const getToken = ... / export function getToken() ...
    const declPattern = `export\\s+(?:default\\s+)?(?:async\\s+)?(?:function\\s+${name}\\b|const\\s+${name}\\b|let\\s+${name}\\b|var\\s+${name}\\b)`
    // 2. 命名列表导出：export { getToken } 或 export { token as getToken }
    const namedPattern = `export\\s*\\{[^}]*\\b(?:as\\s+)?${name}\\b[^}]*\\}`
    return new RegExp(`(?:${declPattern}|${namedPattern})`).test(content)
  })
}
