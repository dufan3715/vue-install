/**
 * @file Pro AI 文档自动生成工具
 * @description
 * 项目创建完成后，读取 package.json 中的 @qin-ui/*-pro 依赖，
 * 使用精确版本执行 `npx --yes <pkg>@<version> init-ai` 生成 AGENTS/skills。
 * 失败时不阻塞项目创建，输出可手动执行的回退命令。
 */

import { spawnSync } from 'node:child_process'
import fs from 'fs-extra'
import path from 'node:path'

/**
 * 从依赖版本范围提取精确版本
 * @param {string} range - 版本范围，如 ^1.7.0
 * @returns {string|null} 精确版本，无法解析时返回 null
 */
export function extractExactVersion(range) {
  const match = String(range || '').match(/\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/)
  return match ? match[0] : null
}

/**
 * 读取 package.json 中的 Pro 依赖
 * @param {string} packageJsonPath - package.json 路径
 * @returns {Array<{ name: string, version: string }>} Pro 包名与精确版本
 */
export function findProDependencies(packageJsonPath) {
  if (!fs.existsSync(packageJsonPath)) return []

  const packageJson = fs.readJsonSync(packageJsonPath)
  const dependencies = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  }

  return Object.entries(dependencies)
    .filter(([name]) => name.startsWith('@qin-ui/') && name.endsWith('-pro'))
    .map(([name, range]) => ({ name, version: extractExactVersion(range) }))
    .filter((item) => Boolean(item.version))
}

/**
 * 执行单个 Pro 包的 init-ai
 * @param {object} options - 执行参数
 * @param {string} options.cwd - 执行目录
 * @param {string} options.packageName - Pro 包名
 * @param {string} options.version - 精确版本
 * @param {number} [options.timeoutMs] - 超时时间
 * @returns {{ ok: boolean, skipped?: boolean, error?: string }} 执行结果
 */
export function runProInitAi({ cwd, packageName, version, timeoutMs = 120_000 }) {
  if (process.env.VUE_INSTALL_SKIP_PRO_INIT_AI === '1') {
    return { ok: true, skipped: true }
  }

  // Windows 下 npx 的实际入口是 npx.cmd，需要经 shell 解析
  const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  const result = spawnSync(npxCommand, ['--yes', `${packageName}@${version}`, 'init-ai'], {
    cwd,
    encoding: 'utf-8',
    shell: process.platform === 'win32',
    stdio: 'pipe',
    timeout: timeoutMs,
  })

  if (result.error) {
    return { ok: false, error: result.error.message }
  }
  if (result.status !== 0) {
    const stderr = String(result.stderr || '').trim()
    return { ok: false, error: stderr || `npx exited with code ${result.status}` }
  }

  return { ok: true }
}

/**
 * 为单个项目生成 Pro AI 文档
 * @param {string} projectDir - 项目目录
 * @returns {Array<object>} 执行结果
 */
export function runProInitAiForProject(projectDir) {
  const deps = findProDependencies(path.join(projectDir, 'package.json'))
  const results = []

  for (const dependency of deps) {
    const result = runProInitAi({
      cwd: projectDir,
      packageName: dependency.name,
      version: dependency.version,
    })
    results.push({ ...dependency, ...result })

    if (result.skipped) continue
    if (result.ok) {
      console.log(`✅ Pro AI 文档已生成：${dependency.name}@${dependency.version}`)
    } else {
      console.log(
        `⚠ Pro AI 文档生成失败：${dependency.name}@${dependency.version}（${result.error}）`,
      )
      console.log(`   可手动执行：npx --yes ${dependency.name}@${dependency.version} init-ai`)
    }
  }

  return results
}

/**
 * 为 Monorepo 生成 Pro AI 文档（从根目录执行，合并到根 AGENTS.md）
 * @param {string} rootDir - Monorepo 根目录
 * @returns {Array<object>} 执行结果
 */
export function runProInitAiForMonorepo(rootDir) {
  const appsDir = path.join(rootDir, 'apps')
  if (!fs.existsSync(appsDir)) return []

  const uniqueDeps = new Map()
  for (const app of fs.readdirSync(appsDir)) {
    const packageJsonPath = path.join(appsDir, app, 'package.json')
    for (const dependency of findProDependencies(packageJsonPath)) {
      uniqueDeps.set(`${dependency.name}@${dependency.version}`, dependency)
    }
  }

  const results = []
  for (const dependency of uniqueDeps.values()) {
    const result = runProInitAi({
      cwd: rootDir,
      packageName: dependency.name,
      version: dependency.version,
    })
    results.push({ ...dependency, ...result })

    if (result.skipped) continue
    if (result.ok) {
      console.log(`✅ Pro AI 文档已生成：${dependency.name}@${dependency.version}`)
    } else {
      console.log(
        `⚠ Pro AI 文档生成失败：${dependency.name}@${dependency.version}（${result.error}）`,
      )
      console.log(
        `   可手动执行：cd ${path.basename(rootDir)} && npx --yes ${dependency.name}@${dependency.version} init-ai`,
      )
    }
  }

  return results
}
