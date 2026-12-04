/**
 * Axios Blob 错误响应验收（需网络 + pnpm）：
 * 生成仅含 axios 功能的项目，安装依赖后通过 Vite SSR 加载 request 模块，
 * 用自定义 adapter 模拟「HTTP 200 + Blob(JSON 错误)」等场景。
 * 用法：node scripts/e2e-axios-blob.mjs
 */
import { execSync } from 'child_process'
import fs from 'fs-extra'
import os from 'os'
import path from 'path'

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const outRoot = path.join(repoRoot, '.e2e-out/axios-blob')
const projectDir = path.join(outRoot, 'app')
const pnpmStoreDir = path.join(os.tmpdir(), 'vue-install-e2e-pnpm-store')

const { featureHandler: axiosHandler } = await import('../modules/create-features/axios/index.js')
const { createFeatureContext, renderFeatureMarkers } = await import('../utils/templateMarkers.js')

// ─────────── 生成最小项目 ───────────
fs.removeSync(outRoot)
fs.ensureDirSync(outRoot)
fs.copySync(path.join(repoRoot, 'modules/create-app/template'), projectDir)
const gitignore = path.join(projectDir, 'gitignore')
if (fs.existsSync(gitignore)) fs.renameSync(gitignore, path.join(projectDir, '.gitignore'))

const pkg = fs.readJsonSync(path.join(projectDir, 'package.json'))
pkg.name = 'axios-blob-e2e'
fs.writeJsonSync(path.join(projectDir, 'package.json'), pkg, { spaces: 2 })
await axiosHandler(true, projectDir)
const featureContext = createFeatureContext({ features: ['axios'], ui: 'none', linter: 'oxc' })
renderFeatureMarkers(path.join(projectDir, 'src/main.ts'), featureContext)
renderFeatureMarkers(path.join(projectDir, 'src/App.vue'), featureContext)
renderFeatureMarkers(path.join(projectDir, 'vite.config.ts'), featureContext)
renderFeatureMarkers(path.join(projectDir, 'index.html'), featureContext)
renderFeatureMarkers(path.join(projectDir, 'src/assets/styles/main.css'), featureContext)

console.log('• 安装依赖...')
execSync(`pnpm install --ignore-scripts --store-dir "${pnpmStoreDir}"`, {
  cwd: projectDir,
  stdio: 'pipe',
  timeout: 10 * 60 * 1000,
})

// ─────────── Vite SSR 运行时断言 ───────────
const { createServer } = await import(path.join(projectDir, 'node_modules/vite/dist/node/index.js'))
const server = await createServer({
  root: projectDir,
  logLevel: 'silent',
  server: { middlewareMode: true },
})

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok })
  console.log(`${ok ? '✔' : '✘'} ${name}${detail ? `：${detail}` : ''}`)
}

/**
 * 构造返回 Blob 的 axios adapter
 * @param {string} body - 响应体文本
 * @param {string} type - Content-Type
 * @returns {Function} adapter
 */
const createBlobAdapter = (body, type) => async (config) => ({
  data: new Blob([body], { type }),
  status: 200,
  statusText: 'OK',
  headers: { 'content-type': type },
  config,
  request: {},
})

try {
  const { BusinessError, createRequest } = await server.ssrLoadModule('/src/utils/request/index.ts')

  // 1. application/json 错误 Blob：拒绝并取 message
  const errors = []
  const inst1 = createRequest({ onError: (error) => errors.push(error.message) }).request
  inst1.defaults.adapter = createBlobAdapter(
    JSON.stringify({ code: 500, message: '下载失败：无权限' }),
    'application/json',
  )
  let e1
  try {
    await inst1({ url: '/download', responseType: 'blob' })
  } catch (error) {
    e1 = error
  }
  check('JSON Blob 错误被拒绝', Boolean(e1), e1?.message)
  check('错误文案取 message', e1?.message === '下载失败：无权限', e1?.message)
  check('onError 回调触发', errors[0] === '下载失败：无权限', errors[0])

  // 2. 未标记 JSON 的 Blob：按普通文件返回（不做文本嗅探）
  const inst2 = createRequest().request
  inst2.defaults.adapter = createBlobAdapter(
    JSON.stringify({ code: 403, message: '禁止下载' }),
    'application/octet-stream',
  )
  const ok2 = await inst2({ url: '/download2', responseType: 'blob' })
  check('未标记 JSON 的 Blob 按文件返回', ok2 instanceof Blob)

  // 3. 正常 Excel Blob 放行
  const inst3 = createRequest().request
  inst3.defaults.adapter = createBlobAdapter(
    'PK\u0003\u0004excel-bytes',
    'application/vnd.ms-excel',
  )
  const ok3 = await inst3({ url: '/excel', responseType: 'blob' })
  check('正常 Excel Blob 返回 Blob', ok3 instanceof Blob)

  // 4. 成功码 JSON Blob：data 被替换为解析后的 JSON
  const inst4 = createRequest().request
  inst4.defaults.adapter = createBlobAdapter(
    JSON.stringify({ code: 0, data: { url: 'x' } }),
    'application/json',
  )
  const ok4 = await inst4({ url: '/success-json', responseType: 'blob' })
  check('成功码 JSON Blob 返回解析后的对象', ok4?.data?.url === 'x', JSON.stringify(ok4))

  // 5. 普通 JSON 错误取 message
  const inst5 = createRequest().request
  inst5.defaults.adapter = createBlobAdapter(
    JSON.stringify({ code: 1, message: '普通错误' }),
    'application/json',
  )
  let e5
  try {
    await inst5({ url: '/json-error' })
  } catch (error) {
    e5 = error
  }
  check('普通 JSON 错误取 message', e5?.message === '普通错误', e5?.message)
  check('业务错误为 BusinessError', e5 instanceof BusinessError && e5?.name === 'BusinessError')
  check('BusinessError 携带业务码', e5?.code === 1, String(e5?.code))

  // 5.1 普通 JSON 错误回退 msg 字段
  const inst5b = createRequest().request
  inst5b.defaults.adapter = createBlobAdapter(
    JSON.stringify({ code: 2, msg: 'msg 字段错误' }),
    'application/json',
  )
  let e5b
  try {
    await inst5b({ url: '/json-msg-error' })
  } catch (error) {
    e5b = error
  }
  check('普通 JSON 错误回退 msg', e5b?.message === 'msg 字段错误', e5b?.message)

  // 6. Blob JSON 401：拒绝并给出可展示文案
  let payload401
  const inst401 = createRequest({ onError: (error) => (payload401 = error) }).request
  inst401.defaults.adapter = createBlobAdapter(
    JSON.stringify({ code: 401, message: '登录已过期' }),
    'application/json',
  )
  let e401
  try {
    await inst401({ url: '/download-401', responseType: 'blob' })
  } catch (error) {
    e401 = error
  }
  check('Blob 401 错误被拒绝', e401?.message === '登录已过期', e401?.message)
  check('onError 文案取 message', payload401?.message === '登录已过期', payload401?.message)

  // 7. 普通成功 JSON 返回 data
  const inst6 = createRequest().request
  inst6.defaults.adapter = async (config) => ({
    data: { code: 0, data: { id: 1 } },
    status: 200,
    statusText: 'OK',
    headers: { 'content-type': 'application/json' },
    config,
    request: {},
  })
  const ok6 = await inst6({ url: '/json-success' })
  check('普通成功 JSON 返回 data', ok6?.data?.id === 1)
} finally {
  await server.close()
}

const failed = results.filter((item) => !item.ok)
console.log(`\nBlob 错误响应验收：${results.length - failed.length} 通过 / ${failed.length} 失败`)
if (failed.length > 0) process.exit(1)
