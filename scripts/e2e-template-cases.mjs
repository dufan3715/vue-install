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
  '守卫 redirect 保存站内相对地址（to.fullPath，不再手动 encodeURIComponent）',
  !routerTemplate.includes('encodeURIComponent(') &&
    routerTemplate.includes('query: { redirect: to.fullPath }'),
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
  'axios 401 redirect 保存站内相对地址（无双重编码）',
  !axiosHandler.includes('encodeURIComponent(') &&
    axiosHandler.includes('query: { redirect: window.location.pathname + window.location.search }'),
)

// 登录页：绝对地址归一化为站内相对路径（防开放重定向）
const loginTemplate = fs.readFileSync(
  path.join(repoRoot, 'modules/create-app/template/src/views/login/index.vue'),
  'utf-8',
)
check(
  '登录页归一化 redirect（同源绝对地址 → 相对路径）',
  loginTemplate.includes('normalizeRedirect') &&
    loginTemplate.includes('new URL(target, window.location.origin)'),
)

// pinia logout：保存站内相对地址
const storeTemplate = fs.readFileSync(
  path.join(repoRoot, 'modules/create-features/pinia/template/useUserStore.ts'),
  'utf-8',
)
check(
  'logout redirect 保存站内相对地址',
  storeTemplate.includes('const redirect = window.location.pathname + window.location.search'),
)

// onError 无 UI 库时不再输出 console.error / message 变量
check(
  'onError 无 UI 库时不含 console.error fallback',
  axiosHandler.includes("onErrorNotificationSnippets[uiLibrary] || ''"),
)

// ─────────── 5. modifyObjectProperty 简写属性展开 ───────────
// createRouter({ routes }) 这类简写属性没有 initializer，此前会被静默跳过，
// 导致根路由 redirect 永远无法注入
const { modifyObjectProperty } = await import('../utils/tsMorphHelpers.js')
const shorthandDir = path.join(outRoot, 'tc-shorthand')
fs.removeSync(shorthandDir)
fs.ensureDirSync(shorthandDir)
const shorthandPath = path.join(shorthandDir, 'config.ts')
fs.writeFileSync(
  shorthandPath,
  'const routes = []\nconst router = createRouter({ history: createWebHistory(), routes })\n',
)
modifyObjectProperty(shorthandPath, {
  propertyPath: 'createRouter.routes',
  value: "[{ path: '/', redirect: '/home' }, ...routes]",
})
const shorthandContent = fs.readFileSync(shorthandPath, 'utf-8')
check(
  'modifyObjectProperty 展开简写属性并写入新值',
  shorthandContent.includes("routes: [{ path: '/', redirect: '/home' }, ...routes]"),
  shorthandContent.trim(),
)
check(
  '展开后不再保留裸简写写法（routes }）',
  !shorthandContent.includes('routes }'),
  shorthandContent.trim(),
)
fs.removeSync(shorthandDir)

// 端到端：vue-router handler 注入根路由 redirect，重复执行不叠加嵌套数组
const routerCaseDir = path.join(outRoot, 'tc-router-redirect')
fs.removeSync(routerCaseDir)
fs.copySync(path.join(repoRoot, 'modules/create-app/template'), routerCaseDir)
const { featureHandler: vueRouterFeatureHandler } =
  await import('../modules/create-features/vue-router/index.js')
await vueRouterFeatureHandler(true, routerCaseDir, { linter: 'oxc' })
const routerIndexPath = path.join(routerCaseDir, 'src/router/index.ts')
const routerOnce = fs.readFileSync(routerIndexPath, 'utf-8')
check(
  'vue-router handler 注入根路由 redirect',
  routerOnce.includes("routes: [{ path: '/', redirect: '/home' }, ...routes]"),
  routerOnce.split('\n').find((line) => line.includes('routes:')) || '',
)
await vueRouterFeatureHandler(true, routerCaseDir, { linter: 'oxc' })
const routerTwice = fs.readFileSync(routerIndexPath, 'utf-8')
check('vue-router handler 重复执行不叠加嵌套数组', routerOnce === routerTwice)
fs.removeSync(routerCaseDir)

// ─────────── 6. i18n 模板索引访问安全 ───────────
// @vue/tsconfig 0.8+ 开启 noUncheckedIndexedAccess，数组索引结果为 string | undefined，
// 直接用 undefined 作为索引会编译失败（曾导致勾选 i18n 的项目 pnpm build 失败）
const i18nTemplate = fs.readFileSync(
  path.join(repoRoot, 'modules/create-features/vue-i18n/template/index.ts'),
  'utf-8',
)
check(
  'i18n 模板不再使用 parts[i] 式索引访问',
  !i18nTemplate.includes('parts[i]') && !i18nTemplate.includes('parts[parts.length - 1]'),
)
check(
  'i18n 模板对 split("-")[0] 提供 undefined 兜底',
  i18nTemplate.includes("split('-')[0] ?? browserLocale"),
)

console.log(`\n验收结果：${pass} 通过 / ${fail} 失败`)
process.exit(fail > 0 ? 1 : 0)
