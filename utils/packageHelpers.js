import { execSync } from 'child_process'

/**
 * 获取 npm 包的最新版本号
 * @param {string} packageName - 包名
 * @param {string} [defaultVersion] - 默认版本（当获取失败或大版本号超过默认版本时使用）
 * @returns {Promise<string>} 版本号
 */
export async function getPackageVersion(packageName, defaultVersion) {
  try {
    const result = execSync(`npm view ${packageName} version`, { encoding: 'utf-8' })
    const latestVersion = result.trim()
    // 如果最新版本的大版本号超过默认版本，使用默认版本（避免破坏性更新）
    if (defaultVersion && latestVersion.split('.')[0] > defaultVersion.split('.')[0]) {
      return defaultVersion
    }
    return latestVersion
  } catch (error) {
    console.warn(`Failed to get latest version for ${packageName}:`, error.message)
    if (defaultVersion) {
      return defaultVersion
    } else {
      throw error
    }
  }
}

