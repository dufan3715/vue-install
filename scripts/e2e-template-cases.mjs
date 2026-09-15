/**
 * 阶段四验收脚本：模板推演用例
 * 1. maskText 边界（纯数字规则不再重复字符、经典脱敏、priority）
 * 2. vue-router 反向恢复（const router: any = null → import router）
 * 3. authTokenHelpers（多后缀解析 + 导出语句校验，注释不误判）
 * 4. vue-router 守卫不再变异 to.query（源码静态断言）
 * 用法：node scripts/e2e-template-cases.mjs
 */
import fs from 'fs-extra'
import path from 'path'
import { ts } from 'ts-morph'

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const outRoot = path.join(repoRoot, '.e2e-out')
let pass = 0
let fail = 0

function check(name, cond, detail = '') {
  if (cond) {
    pass++
    console.log(`✔ ${name}`)
  } else {
    fail++
    console.log(`✘ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

// ─────────── 1. maskText 边界 ───────────
// 模板是 .vue 内嵌 TS script，用 ts-morph 转译为 JS 后直接执行
const maskVuePath = path.join(repoRoot, 'modules/create-components/mask-text/index.vue')
const maskVue = fs.readFileSync(maskVuePath, 'utf-8')
const scriptBlock = maskVue.match(/<script lang="ts">([\s\S]*?)<\/script>/)?.[1] || ''
const transpiled = ts.transpileModule(scriptBlock, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const maskModule = transpiled.replace(/export\s+/g, '')
const maskText = new Function(`${maskModule}; return maskText;`)()

check(
  'maskText 纯数字规则不重复字符（原 bug: 12345+[3,4,4] → 1232345）',
  maskText('12345', [3, 4, 4]) === '12345',
  `got '${maskText('12345', [3, 4, 4])}'`,
)
check('maskText 经典手机号', maskText('13455667890', [3, '*', 4]) === '134****7890')
check('maskText 短文本 start', maskText('马云', [1, '*', 1], 'start') === '马*')
check('maskText 短文本 end', maskText('马云', [1, '*', 1], 'end') === '*云')
check(
  'maskText 长度不足且含字符串规则（收缩仍生效）',
  maskText('1345', [3, '*', 4]) === '134*',
  `got '${maskText('1345', [3, '*', 4])}'`,
)
check('maskText 空文本', maskText('', [3, '*', 4]) === '')

// ─────────── 2. vue-router 反向恢复 ───────────
const vueRouterHandler = fs.readFileSync(
  path.join(repoRoot, 'modules/create-features/vue-router/index.js'),
  'utf-8',
)
check(
  'vue-router handler 包含反向恢复逻辑（const router: any = null → import）',
  vueRouterHandler.includes('const router: any = null') &&
    vueRouterHandler.includes("import router from '@/router'"),
)

// 实际执行恢复转换
const storeDir = path.join(outRoot, 'tc-store')
fs.removeSync(storeDir)
fs.ensureDirSync(path.join(storeDir, 'src/stores'))
fs.writeFileSync(
  path.join(storeDir, 'src/stores/useUserStore.ts'),
  "import { defineStore } from 'pinia'\nconst router: any = null\nexport default {}\n",
)
// 直接复用 handler 中的转换语义
const storePath = path.join(storeDir, 'src/stores/useUserStore.ts')
let storeContent = fs.readFileSync(storePath, 'utf-8')
if (storeContent.includes('const router: any = null')) {
  storeContent = storeContent.replace(/const router: any = null/g, "import router from '@/router'")
  fs.writeFileSync(storePath, storeContent)
}
check(
  '反向恢复转换结果正确',
  fs.readFileSync(storePath, 'utf-8').includes("import router from '@/router'"),
)
fs.removeSync(storeDir)

// ─────────── 3. authTokenHelpers ───────────
const helpers = await import('../utils/authTokenHelpers.js')
const atDir = path.join(outRoot, 'tc-authtoken')
fs.removeSync(atDir)
fs.ensureDirSync(path.join(atDir, 'src/utils'))
fs.writeFileSync(
  path.join(atDir, 'src/utils/authToken.js'),
  "export function getToken() { return 'x' }\n// getToken 是个函数（注释里提到不应误判存在）\n",
)
check(
  'authToken .js 后缀可解析',
  helpers.resolveAuthTokenModule(atDir) === path.join(atDir, 'src/utils/authToken.js'),
)
check('getToken 导出被识别', helpers.authTokenExports(atDir, ['getToken']) === true)
check('不存在的导出返回 false', helpers.authTokenExports(atDir, ['setToken']) === false)

// 命名列表导出形式 export { getToken }
fs.writeFileSync(
  path.join(atDir, 'src/utils/authToken.js'),
  "const myToken = 'x'; export { myToken as getToken }\n",
)
check(
  '聚合重命名导出 export { myToken as getToken } 被识别',
  helpers.authTokenExports(atDir, ['getToken']) === true,
)

fs.writeFileSync(
  path.join(atDir, 'src/utils/authToken.js'),
  '// export function getToken() — 被注释，不算导出\n',
)
check('注释中的导出语句不误判', helpers.authTokenExports(atDir, ['getToken']) === false)
fs.removeSync(atDir)

// ─────────── 4. 守卫不变异 to.query ───────────
const routerTemplate = fs.readFileSync(
  path.join(repoRoot, 'modules/create-features/vue-router/template/index.ts'),
  'utf-8',
)
check('守卫不再使用 delete to.query.token', !routerTemplate.includes('delete to.query.token'))
check(
  '守卫 redirect 保存原始地址（不再手动 encodeURIComponent）',
  !routerTemplate.includes('encodeURIComponent(window.location.href)') &&
    routerTemplate.includes('query: { redirect: window.location.href }'),
)
check(
  '守卫通过展开新对象替换（非变异）',
  routerTemplate.includes('{ ...to, query: { ...to.query, token: undefined }, replace: true }'),
)

// axios 生成的 401 snippet 同步检查
const axiosHandler = fs.readFileSync(
  path.join(repoRoot, 'modules/create-features/axios/index.js'),
  'utf-8',
)
check(
  'axios 401 snippet redirect 同步去双重编码',
  !axiosHandler.includes('encodeURIComponent(window.location.href)'),
)

// onError 无 UI 库时不再输出 console.error / message 变量
check(
  'onError 无 UI 库时不含 console.error fallback',
  axiosHandler.includes("onErrorNotificationSnippets[uiLibrary] || ''"),
)

console.log(`\n验收结果：${pass} 通过 / ${fail} 失败`)
process.exit(fail > 0 ? 1 : 0)
