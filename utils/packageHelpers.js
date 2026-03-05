import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

// 内存缓存，避免在同一个脚手架进程中反复查询同一个包
const versionCache = new Map()

/**
 * 获取 npm 包的最新版本号
 * @param {string} packageName - 包名
 * @param {string} [defaultVersion] - 默认版本（当获取失败或大版本号超过默认版本时使用）
 * @returns {Promise<string>} 版本号
 */
export async function getPackageVersion(packageName, defaultVersion) {
  if (versionCache.has(packageName)) {
    return versionCache.get(packageName)
  }

  try {
    // 使用异步执行，不阻塞事件循环
    const { stdout } = await execAsync(`npm view ${packageName} version`, { encoding: 'utf-8' })
    const latestVersion = stdout.trim()

    // 如果最新版本的大版本号超过默认版本，使用默认版本（避免破坏性更新）
    let finalVersion = latestVersion
    if (defaultVersion && latestVersion.split('.')[0] > defaultVersion.split('.')[0]) {
      finalVersion = defaultVersion
    }

    versionCache.set(packageName, finalVersion)
    return finalVersion
  } catch (error) {
    console.warn(`Failed to get latest version for ${packageName}:`, error.message)
    if (defaultVersion) {
      versionCache.set(packageName, defaultVersion)
      return defaultVersion
    } else {
      throw error
    }
  }
}
