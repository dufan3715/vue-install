/**
 * F5：先 Pinia 后 Axios 时恢复用户 API 导入
 * 用法：node scripts/e2e-pinia-axios-order.mjs
 */
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outRoot = path.join(repoRoot, '.e2e-out/f5')
const { featureHandler: piniaHandler } = await import('../modules/create-features/pinia/index.js')
const { featureHandler: axiosHandler } = await import('../modules/create-features/axios/index.js')

let passed = 0
let failed = 0
const check = (name, ok) => {
  if (ok) {
    console.log(`✔ ${name}`)
    passed++
  } else {
    console.error(`✘ ${name}`)
    failed++
  }
}

async function createProject(name) {
  const dir = path.join(outRoot, name)
  fs.removeSync(dir)
  fs.copySync(path.join(repoRoot, 'modules/create-app/template'), dir)
  fs.removeSync(path.join(dir, 'src/api'))
  return dir
}

const storePathOf = (dir) => path.join(dir, 'src/stores/useUserStore.ts')
const apiPathOf = (dir) => path.join(dir, 'src/api/user.ts')
const fallbackText = 'const fetchUserInfo = async () => ({ data: {} })'
const importText = "import { fetchUserInfo, httpLogout } from '@/api/user'"

// 1. 先 Pinia：无 API 时写入 fallback
const dir = await createProject('restore')
await piniaHandler(true, dir, { useVueRouter: false })
check(
  '先装 Pinia 注入 API fallback',
  fs.readFileSync(storePathOf(dir), 'utf-8').includes(fallbackText),
)
check('先装 Pinia 不生成 API 文件', !fs.existsSync(apiPathOf(dir)))

// 2. 后 Axios：补齐 API 并恢复真实 import
await axiosHandler(true, dir)
const storeAfterAxios = fs.readFileSync(storePathOf(dir), 'utf-8')
check('后装 Axios 恢复 API import', storeAfterAxios.includes(importText))
check('后装 Axios 移除 fallback', !storeAfterAxios.includes(fallbackText))
check('后装 Axios 补齐用户 API 文件', fs.existsSync(apiPathOf(dir)))

// 3. 幂等
await axiosHandler(true, dir)
check('重复安装 Axios 不重复注入', fs.readFileSync(storePathOf(dir), 'utf-8') === storeAfterAxios)

// 4. 自定义 API 缺少导出时保持 fallback，不破坏文件
const customDir = await createProject('custom')
await piniaHandler(true, customDir, { useVueRouter: false })
const customApi = 'export const something = 1\n'
fs.outputFileSync(apiPathOf(customDir), customApi)
await axiosHandler(true, customDir)
check(
  '自定义 API 缺少导出时保持 fallback',
  fs.readFileSync(storePathOf(customDir), 'utf-8').includes(fallbackText),
)
check('自定义 API 不被覆盖', fs.readFileSync(apiPathOf(customDir), 'utf-8') === customApi)

// 5. 卸载 Axios 时退回 fallback
await axiosHandler(false, dir)
const storeAfterUninstall = fs.readFileSync(storePathOf(dir), 'utf-8')
check('卸载 Axios 恢复 fallback', storeAfterUninstall.includes(fallbackText))
check('卸载 Axios 删除 API 目录', !fs.existsSync(path.join(dir, 'src/api')))

console.log(`\nF5 验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
fs.removeSync(outRoot)
