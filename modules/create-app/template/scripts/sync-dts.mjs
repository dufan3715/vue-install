/**
 * 启动一次 Vite（middleware 模式，不监听端口），让插件生成以下文件：
 * - .eslintrc-auto-import.json（unplugin-auto-import）
 * - auto-imports.d.ts（unplugin-auto-import）
 * - components.d.ts（unplugin-vue-components）
 * - route-map.d.ts（unplugin-vue-router）
 *
 * 背景：这些文件被 .gitignore 忽略，但 ESLint/Oxlint 与 vue-tsc 依赖它们；
 * 全新克隆后需在 lint/build 前先生成。monorepo 场景会自动处理各子应用与根配置。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'vite'

const cwd = process.cwd()

/**
 * 在指定目录启动一次 Vite 后立即关闭，触发插件写文件
 * @param {string} root - 项目目录
 * @returns {Promise<boolean>} 是否存在 Vite 配置并执行
 */
async function bootVite(root) {
  const hasConfig = ['vite.config.ts', 'vite.config.js', 'vite.config.mjs'].some((file) =>
    fs.existsSync(path.join(root, file)),
  )
  if (!hasConfig) return false

  const server = await createServer({
    logLevel: 'silent',
    root,
    server: { middlewareMode: true },
  })
  await server.close()
  return true
}

/**
 * 向上查找 pnpm workspace 根目录
 * @param {string} start - 起始目录
 * @returns {string|null} workspace 根目录
 */
function findWorkspaceRoot(start) {
  let dir = start
  for (;;) {
    if (fs.existsSync(path.join(dir, 'pnpm-workspace.yaml'))) return dir
    const parent = path.dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

const workspaceRoot = findWorkspaceRoot(cwd)

// 当前目录是应用（含 vite.config.*）：只启动当前应用
if (await bootVite(cwd)) {
  if (workspaceRoot && workspaceRoot !== cwd) {
    const appJson = path.join(cwd, '.eslintrc-auto-import.json')
    const rootJson = path.join(workspaceRoot, '.eslintrc-auto-import.json')
    if (!fs.existsSync(rootJson) && fs.existsSync(appJson)) {
      fs.copyFileSync(appJson, rootJson)
    }
  }
} else if (workspaceRoot) {
  // workspace 根目录：依次启动各子应用，并用首个应用的 JSON 补齐根配置
  const appsDir = path.join(workspaceRoot, 'apps')
  if (fs.existsSync(appsDir)) {
    let firstJson = null
    for (const app of fs.readdirSync(appsDir)) {
      const appDir = path.join(appsDir, app)
      if (!fs.statSync(appDir).isDirectory()) continue
      if (!(await bootVite(appDir))) continue
      const appJson = path.join(appDir, '.eslintrc-auto-import.json')
      if (!firstJson && fs.existsSync(appJson)) firstJson = appJson
    }
    const rootJson = path.join(workspaceRoot, '.eslintrc-auto-import.json')
    if (!fs.existsSync(rootJson) && firstJson) {
      fs.copyFileSync(firstJson, rootJson)
    }
  }
}
