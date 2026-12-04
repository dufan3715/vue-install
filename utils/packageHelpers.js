/**
 * @file 依赖包版本获取与 CLI 版本工具
 * @description
 * 提供通过 npm view 动态查询满足 semver 范围的最新包版本号（带内存缓存），
 * 以及获取当前脚手架自身的名称与版本号。
 */

import { execFile } from 'child_process'
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { promisify } from 'util'

const execFileAsync = promisify(execFile)

// 进程级包版本内存缓存（只缓存查询成功的结果；fallback 不缓存，允许后续重试）
const versionCache = new Map()

/**
 * 获取 npm 可执行文件名
 * Windows 下 npm 实际入口是 npm.cmd，需要经 shell 启动。
 * @returns {string} npm 命令
 */
export function getNpmCommand() {
  return process.platform === 'win32' ? 'npm.cmd' : 'npm'
}

/**
 * 执行 npm view 的跨平台参数与选项
 * @param {string[]} args - npm 参数
 * @returns {{ command: string, args: string[], options: object }} 执行配置
 */
export function getNpmInvocation(args) {
  const isWindows = process.platform === 'win32'
  return {
    command: getNpmCommand(),
    // Windows cmd.exe 会解释 ^，semver 范围必须整体加引号
    args: isWindows ? args.map((arg) => `"${arg.replace(/"/g, '\\"')}"`) : args,
    options: {
      encoding: 'utf-8',
      timeout: 15_000,
      windowsHide: true,
      shell: isWindows,
    },
  }
}

/**
 * 判断是否为 pnpm workspace 协议（workspace:* / ^ / ~ / 具体版本）
 * @param {string} version - 版本声明
 * @returns {boolean} 是否 workspace 协议
 */
export function isWorkspaceProtocol(version) {
  return /^workspace:/i.test(version)
}

/**
 * 判断是否为非 registry 版本声明（workspace/file/link/npm alias/git 等）。
 * 这类声明必须原样保留，不能查询 npm，也不能加 ^ 前缀。
 * @param {string} version - 版本声明
 * @returns {boolean} 是否跳过版本查询
 */
function isNonRegistrySpec(version) {
  return (
    /^(?:workspace|file|link|portal|patch|catalog|npm):/i.test(version) ||
    /^(?:git\+|git:|https?:|github:|gitlab:|bitbucket:)/i.test(version) ||
    version === '*' ||
    version === 'latest'
  )
}

/**
 * 规范化并校验 fallback 版本（只接受纯 semver，不接受范围）
 * @param {string} [defaultVersion] - 默认版本或范围
 * @returns {string|undefined} 纯版本号
 */
function normalizeFallbackVersion(defaultVersion) {
  const fallback = defaultVersion?.replace(/^[\^~>=<\s]+/, '').trim()
  if (!fallback) return undefined
  if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(fallback)) {
    throw new Error(`无效的 fallback 版本：${defaultVersion}`)
  }
  return fallback
}

/**
 * 获取 npm 上 latest dist-tag 对应的最新版本（跨 major）
 *
 * 与 getPackageVersion 的区别：不限定 semver 范围，直接取 `npm view <pkg> version`
 * 查询失败时回退到 fallbackVersion（去前缀）。
 *
 * @param {string} packageName - 包名
 * @param {string} [fallbackVersion] - 查询失败时的回退版本
 * @returns {Promise<string>} 纯版本号
 */
export async function getLatestPackageVersion(packageName, fallbackVersion) {
  if (fallbackVersion && isNonRegistrySpec(fallbackVersion)) {
    return fallbackVersion
  }

  const cacheKey = `${packageName}@latest`
  if (versionCache.has(cacheKey)) {
    return versionCache.get(cacheKey)
  }

  const fallback = normalizeFallbackVersion(fallbackVersion)

  try {
    const invocation = getNpmInvocation(['view', packageName, 'version'])
    const { stdout } = await execFileAsync(invocation.command, invocation.args, invocation.options)
    const lines = stdout.trim().split('\n').filter(Boolean)
    const lastLine = lines[lines.length - 1]
    const version = lastLine.includes("'") ? lastLine.match(/'([^']+)'/)?.[1] : lastLine.trim()

    if (version) {
      versionCache.set(cacheKey, version)
      return version
    }
    if (fallback) {
      return fallback
    }
    throw new Error(`Failed to parse latest version from npm view output: ${stdout}`)
  } catch (error) {
    console.warn(
      `Failed to get latest version for ${packageName}:`,
      error.message,
      fallback ? `（使用回退版本 ${fallback}，不缓存）` : '',
    )
    if (fallback) return fallback
    throw error
  }
}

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
        version: pkg.version || '0.4.0',
      }
    }
  } catch {
    // 忽略异常并返回默认
  }
  return {
    name: '@qin-ui/vue-install',
    version: '0.4.0',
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
  // workspace/file/link/npm alias 等不是 registry 版本，原样保留
  if (defaultVersion && isNonRegistrySpec(defaultVersion)) {
    return defaultVersion
  }

  // 没有 fallback 时按 latest 查询，避免构造出 ^undefined 这样的非法范围
  if (!defaultVersion) {
    return getLatestPackageVersion(packageName)
  }

  // 构造查询范围
  const hasPrefix = /^[\^~>=<]/.test(defaultVersion)
  const queryRange = hasPrefix ? defaultVersion : `^${defaultVersion}`
  const cacheKey = `${packageName}@${queryRange}`

  if (versionCache.has(cacheKey)) {
    return versionCache.get(cacheKey)
  }

  // 提取纯版本号用于 fallback（去掉前缀）
  const fallbackVersion = normalizeFallbackVersion(defaultVersion)

  try {
    // execFile 直接传参执行并配置 15 秒超时时间（Windows 下需调用 npm.cmd）
    const invocation = getNpmInvocation(['view', `${packageName}@${queryRange}`, 'version'])
    const { stdout } = await execFileAsync(invocation.command, invocation.args, invocation.options)
    const lines = stdout.trim().split('\n').filter(Boolean)
    const lastLine = lines[lines.length - 1]
    // npm view 输出格式：单个匹配时为纯版本号 "3.5.39"，多个匹配时为 "vue@3.5.39 '3.5.39'"
    const version = lastLine.includes("'") ? lastLine.match(/'([^']+)'/)?.[1] : lastLine.trim()

    if (version) {
      versionCache.set(cacheKey, version)
      return version
    }

    // 解析失败，用 fallback（不缓存，后续可重试）
    if (fallbackVersion) return fallbackVersion
    throw new Error(`Failed to parse version from npm view output: ${stdout}`)
  } catch (error) {
    console.warn(
      `Failed to get version for ${packageName}@${queryRange}:`,
      error.message,
      fallbackVersion ? `（使用回退版本 ${fallbackVersion}，不缓存）` : '',
    )
    if (fallbackVersion) return fallbackVersion
    throw error
  }
}
