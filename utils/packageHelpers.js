/**
 * @file 依赖包版本获取与 CLI 版本工具
 * @description
 * 提供通过 npm view 动态查询满足 semver 范围的最新包版本号（带内存缓存），
 * 以及获取当前脚手架自身的名称与版本号。
 */

import { exec } from 'child_process'
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { promisify } from 'util'

const execAsync = promisify(exec)

// 内存缓存，避免在同一个脚手架进程中反复查询同一个包
const versionCache = new Map()

/**
 * 获取当前脚手架包信息（名称与版本）
 * @returns {{ name: string, version: string }}
 */
export function getCliInfo() {
  try {
    const currentDir = path.dirname(fileURLToPath(import.meta.url))
    const pkgPath = path.join(currentDir, '../package.json')
    if (fs.existsSync(pkgPath)) {
      const pkg = fs.readJsonSync(pkgPath)
      return {
        name: pkg.name || '@qin-ui/vue-install',
        version: pkg.version || '0.3.0',
      }
    }
  } catch {
    // 忽略异常并返回默认
  }
  return {
    name: '@qin-ui/vue-install',
    version: '0.3.0',
  }
}

/**
 * 获取满足 semver 范围的最新版本号
 *
 * 通过 `npm view "<pkg>@<range>" version` 查询满足范围的最新版本
 * - defaultVersion 带前缀（如 ^3.5.24、~6.0.3）：按该范围查询
 * - defaultVersion 为纯版本号（如 3.5.24）：默认加 ^ 前缀查询
 * - 返回值始终是纯版本号（不含前缀）
 *
 * @param {string} packageName - 包名
 * @param {string} [defaultVersion] - 默认版本或 semver 范围（查询失败时作为 fallback）
 * @returns {Promise<string>} 纯版本号
 */
export async function getPackageVersion(packageName, defaultVersion) {
  // 构造查询范围
  const hasPrefix = defaultVersion && /^[\^~>=<]/.test(defaultVersion)
  const queryRange = hasPrefix ? defaultVersion : `^${defaultVersion}`
  const cacheKey = `${packageName}@${queryRange}`

  if (versionCache.has(cacheKey)) {
    return versionCache.get(cacheKey)
  }

  // 提取纯版本号用于 fallback（去掉前缀）
  const fallbackVersion = defaultVersion?.replace(/^[\^~>=<\s]+/, '')

  try {
    // npm view "<pkg>@<range>" version 返回满足范围的所有版本
    // 当匹配多个版本时输出多行，取最后一行即为最新的
    const { stdout } = await execAsync(`npm view "${packageName}@${queryRange}" version`, {
      encoding: 'utf-8',
    })
    const lines = stdout.trim().split('\n').filter(Boolean)
    const lastLine = lines[lines.length - 1]
    // npm view 输出格式：单个匹配时为纯版本号 "3.5.39"，多个匹配时为 "vue@3.5.39 '3.5.39'"
    const version = lastLine.includes("'") ? lastLine.match(/'([^']+)'/)?.[1] : lastLine.trim()

    if (version) {
      versionCache.set(cacheKey, version)
      return version
    }

    // 解析失败，用 fallback
    if (fallbackVersion) {
      versionCache.set(cacheKey, fallbackVersion)
      return fallbackVersion
    }
    throw new Error(`Failed to parse version from npm view output: ${stdout}`)
  } catch (error) {
    console.warn(`Failed to get version for ${packageName}@${queryRange}:`, error.message)
    if (fallbackVersion) {
      versionCache.set(cacheKey, fallbackVersion)
      return fallbackVersion
    }
    throw error
  }
}
