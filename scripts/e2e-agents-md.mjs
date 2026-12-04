/**
 * AGENTS.md 规范生成验收（离线）：
 * 1. 单应用完整功能：章节、条件模块、技术栈与命令齐全
 * 2. 无功能项目：仍有通用规范，且不出现未选中模块
 * 3. Monorepo：结构与边界、子应用 UI 归属、根命令
 * 4. 无未替换占位符
 * 用法：node scripts/e2e-agents-md.mjs
 */
import { execSync } from 'node:child_process'
import fs from 'fs-extra'
import path from 'path'

// 离线验收不执行 npx init-ai
process.env.VUE_INSTALL_SKIP_PRO_INIT_AI = '1'

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const outRoot = path.join(repoRoot, '.e2e-out/agents-md')
const { generateAgentsMd } = await import('../utils/agentDocs.js')
const { resolveBrowserBaseline } = await import('../utils/browserSupport.js')
const { sortScripts } = await import('../utils/packageScripts.js')

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? '✔' : '✘'} ${name}${detail ? `：${detail}` : ''}`)
}

const cliInfo = { name: '@qin-ui/vue-install', version: 'test' }

const sortedScripts = sortScripts({
  clean: 'clean',
  unknown: 'unknown',
  dev: 'dev',
  lint: 'lint',
  build: 'build',
})
check(
  'scripts 排序保留未知脚本',
  JSON.stringify(Object.keys(sortedScripts)) ===
    JSON.stringify(['dev', 'build', 'lint', 'clean', 'unknown']),
)

const defaultBaseline = resolveBrowserBaseline({}).baseline
check(
  '浏览器基线默认跟随 Vite 8',
  defaultBaseline.chrome === 111 &&
    defaultBaseline.edge === 111 &&
    defaultBaseline.firefox === 114 &&
    defaultBaseline.safari === 16.4,
)
const tailwindBaseline = resolveBrowserBaseline({ styleTools: ['tailwindcss'] }).baseline
check('Tailwind 4 将 Firefox 基线提升到 128', tailwindBaseline.firefox === 128)
const elementBaseline = resolveBrowserBaseline({ uiLibrary: 'element-plus' }).baseline
const vantBaseline = resolveBrowserBaseline({ uiLibrary: 'vant' }).baseline
const mobileBaseline = resolveBrowserBaseline({ uiLibrary: 'antdv-next-mobile' }).baseline
check(
  'UI 库不抬高 Vite 默认基线',
  elementBaseline.chrome === 111 && vantBaseline.chrome === 111 && mobileBaseline.ios === 16.4,
)

/**
 * 生成并读取 AGENTS.md
 * @param {string} name - 目录名
 * @param {object} options - 生成参数
 * @returns {string} 文件内容
 */
function build(name, options) {
  const dir = path.join(outRoot, name)
  fs.removeSync(dir)
  fs.ensureDirSync(dir)
  generateAgentsMd(dir, { projectName: name, cliInfo, ...options })
  return fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf-8')
}

// ─────────── 1. 单应用完整功能 ───────────
const full = build('full', {
  features: ['vue-router', 'pinia', 'axios', 'vue-i18n', 'theme', 'ui-layout'],
  linter: 'eslint',
  uiLibrary: 'antdv-next-mobile',
  styleTools: ['tailwindcss'],
  jsx: true,
  pro: true,
})

for (const heading of [
  '## 0. 强制规则',
  '## 1. 项目结构与职责',
  '## 3. 代码实现规范',
  '## 4. 命名规范',
  '## 5. 逻辑拆分与复用',
  '## 6. 注释与文档规范',
  '## 7. 条件模块规范',
  '## 11. 质量门禁',
  '## 12. Git 与提交规范',
  '## 13. AI 协作规则',
  '## 14. 变更自查清单',
  '## 15. 功能模块速查（skills 索引）',
]) {
  check(`完整项目包含 ${heading}`, full.includes(heading))
}

for (const ruleHeading of [
  '### 路由（Vue Router）',
  '### 状态管理（Pinia）',
  '### 网络请求（Axios）',
  '### 国际化（vue-i18n）',
  '### 主题（Theme）',
  '### UI 组件库（Antdv Next Mobile）',
  '### 样式（Tailwind CSS v4）',
  '### Pro 高级组件',
]) {
  check(`完整项目条件模块 ${ruleHeading}`, full.includes(ruleHeading))
}

check('完整项目 ESLint 文案', full.includes('ESLint 10 + Prettier'))
check('完整项目 JSX 能力', full.includes('JSX/TSX'))
check('完整项目质量命令', full.includes('pnpm lint') && full.includes('pnpm build'))
check(
  '完整项目 Blob 下载规则',
  full.includes("responseType: 'blob'") && full.includes('Content-Type'),
)
check(
  '页面接口就近约定',
  full.includes('views/userProfile/api/index.ts') && full.includes('全局通用接口'),
)
check('页面命名 camelCase', full.includes('views/userProfile/index.vue'))
check(
  '页面命名不再使用 kebab-case',
  !full.includes('views/user-profile') && !full.includes('<kebab-case>/index.vue'),
)
check(
  '单应用 skill 路径为根 .agents',
  full.includes('`.agents/skills/pinia/SKILL.md`') &&
    full.includes('`.agents/skills/ui-layout/SKILL.md`'),
)

check('完整项目无占位符', !full.includes('{{'), full.match(/\{\{[^}]+\}\}/)?.[0] || '')

// ─────────── 2. 无功能项目 ───────────
const empty = build('empty', { features: [], linter: 'oxc' })
check(
  '无功能项目仍生成规范',
  empty.includes('## 3. 代码实现规范') && empty.includes('## 14. 变更自查清单'),
)
check('无功能项目提示未集成模块', empty.includes('本项目未集成可选功能模块'))
check('无功能项目不出现路由规则', !empty.includes('### 路由（Vue Router）'))
check('无功能项目无占位符', !empty.includes('{{'))
check(
  '无功能项目默认命令',
  empty.includes('| 代码检查 | `pnpm lint` |') &&
    empty.includes('| 类型检查 + 构建 | `pnpm build` |'),
)

// ─────────── 3. Monorepo ───────────
const mono = build('mono', {
  features: [
    'vue-router',
    'pinia',
    'axios',
    'vue-i18n',
    'theme',
    { key: 'ui-layout', apps: ['pc', 'h5'] },
  ],
  apps: [
    { name: 'pc', dir: 'apps/pc', ui: 'antdv-next' },
    { name: 'h5', dir: 'apps/h5', ui: 'vant' },
  ],
  linter: 'oxc',
  styleTools: ['tailwindcss'],
  pro: true,
})

check('Monorepo 结构说明', mono.includes('pnpm workspace') && mono.includes('apps/pc'))
check(
  'Monorepo 边界规则',
  mono.includes('### Monorepo 约束') && mono.includes('`apps/*` 之间禁止互相 import'),
)
check('Monorepo 子应用 UI 归属', mono.includes('pc：Antdv Next；h5：Vant 4'))
check(
  'Monorepo skills 适用应用列',
  mono.includes('| 功能 | 源码目录 | 适用应用 | 文档 |') && mono.includes('| pc / h5 |'),
)
check('Monorepo 根命令', mono.includes('pnpm -w lint') && mono.includes('pnpm -F <app> build'))
check('Monorepo Pro 规则', mono.includes('### Pro 高级组件') && mono.includes('@qin-ui/*-pro'))
check(
  'Monorepo skill 路径指向各子应用',
  mono.includes(
    '`apps/pc/.agents/skills/pinia/SKILL.md` / `apps/h5/.agents/skills/pinia/SKILL.md`',
  ),
)
check(
  'Monorepo ui-layout 路径仅包含实际应用',
  mono.includes('`apps/pc/.agents/skills/ui-layout/SKILL.md`') &&
    mono.includes('`apps/h5/.agents/skills/ui-layout/SKILL.md`'),
)
check(
  'Monorepo 不再写根 skill 路径',
  !mono.includes('| `.agents/skills/pinia/SKILL.md` |') &&
    mono.includes('`apps/<app>/.agents/skills/*`'),
)

check('Monorepo 无占位符', !mono.includes('{{'))

// ─────────── 3.1 实际单应用创建流程（完整功能） ───────────
const { createProject } = await import('../modules/create-app/index.js')
const singleRoot = path.join(outRoot, 'real-single')
fs.removeSync(singleRoot)
fs.ensureDirSync(singleRoot)
const singleCwd = process.cwd()
try {
  process.chdir(singleRoot)
  await createProject({
    projectName: 'real-single',
    linter: 'eslint',
    baseFeatures: ['vueRouter', 'pinia', 'axios', 'i18n', 'theme', 'jsx'],
    styleTools: ['tailwindcss'],
    uiLibraries: 'ant-design-vue',
    proComponents: 'yes',
  }).run()
} finally {
  process.chdir(singleCwd)
}
const realSingleAgents = fs.readFileSync(path.join(singleRoot, 'real-single/AGENTS.md'), 'utf-8')
check('实际单应用生成 AGENTS.md', realSingleAgents.includes('## 0. 强制规则'))
check('实际单应用包含最简实现规则', realSingleAgents.includes('实现保持最简'))
check('实际单应用路由规则', realSingleAgents.includes('### 路由（Vue Router）'))
check('实际单应用 UI 规则', realSingleAgents.includes('### UI 组件库（Ant Design Vue 4）'))
check('实际单应用 Pro 规则', realSingleAgents.includes('### Pro 高级组件'))
check(
  '实际单应用命令',
  realSingleAgents.includes('pnpm lint') && realSingleAgents.includes('pnpm build'),
)
check('实际单应用无占位符', !realSingleAgents.includes('{{'))

const realSingleViteConfig = fs.readFileSync(
  path.join(singleRoot, 'real-single/vite.config.ts'),
  'utf-8',
)
check(
  '单应用 vite.config 使用 import.meta.dirname',
  !realSingleViteConfig.includes('__dirname') &&
    realSingleViteConfig.includes('import.meta.dirname'),
)

const realSingleIndex = fs.readFileSync(path.join(singleRoot, 'real-single/index.html'), 'utf-8')
check(
  '单应用注入浏览器兼容提示',
  realSingleIndex.includes('<!-- browser-support:start -->') &&
    realSingleIndex.includes('当前浏览器版本过低') &&
    realSingleIndex.includes('"firefox":128') &&
    !realSingleIndex.includes('下载 Chrome') &&
    !realSingleIndex.includes('typeof Proxy') &&
    realSingleIndex.indexOf('<!-- browser-support:start -->') <
      realSingleIndex.indexOf('<script type="module"'),
)

const realSingleAppVue = fs.readFileSync(path.join(singleRoot, 'real-single/src/App.vue'), 'utf-8')
check(
  '实际单应用 ConfigProvider 包裹 Provider',
  realSingleAppVue.includes('<a-config-provider') &&
    realSingleAppVue.indexOf('<a-config-provider') <
      realSingleAppVue.indexOf('<ProComponentProvider'),
)

check(
  '单应用无脚手架内部注释标记',
  !realSingleAppVue.includes('// i18n:antd-locale') &&
    !realSingleAppVue.includes('// theme:antd-theme'),
)

check(
  '单应用 i18n 使用 ref + watchEffect',
  realSingleAppVue.includes('const antdLocale = ref(zhCN)') &&
    realSingleAppVue.includes('watchEffect(') &&
    !realSingleAppVue.includes('const antdLocale = computed(') &&
    !realSingleAppVue.includes('watch('),
)

const realSingleLayoutVue = fs.readFileSync(
  path.join(singleRoot, 'real-single/src/components/Layout/index.vue'),
  'utf-8',
)
const realSingleSiderVue = fs.readFileSync(
  path.join(singleRoot, 'real-single/src/components/Layout/Sider.vue'),
  'utf-8',
)
const realSingleHeaderVue = fs.readFileSync(
  path.join(singleRoot, 'real-single/src/components/Layout/Header.vue'),
  'utf-8',
)
check(
  'Layout/Sider/Header 无复述式注释',
  !realSingleLayoutVue.includes('<!-- 顶部 header -->') &&
    !realSingleSiderVue.includes('// 当前选中的菜单项 Key') &&
    !realSingleSiderVue.includes('// 按 order 升序排序') &&
    !realSingleHeaderVue.includes('<!-- 面包屑 -->'),
)

const realSingleRouterVue = fs.readFileSync(
  path.join(singleRoot, 'real-single/src/router/index.ts'),
  'utf-8',
)
check('router 无注释死代码', !realSingleRouterVue.includes('// if (!token)'))

const realSingleApiTs = fs.readFileSync(
  path.join(singleRoot, 'real-single/src/api/user.ts'),
  'utf-8',
)
const realSingleRequestTs = fs.readFileSync(
  path.join(singleRoot, 'real-single/src/utils/request/index.ts'),
  'utf-8',
)
check(
  '导出 API 类型含 @description',
  realSingleApiTs.includes('@description') && realSingleRequestTs.includes('@description'),
)

const singleGitDir = path.join(singleRoot, 'real-single/.git')
const singleGitHooksPath = execSync('git config --get core.hooksPath', {
  cwd: path.join(singleRoot, 'real-single'),
  encoding: 'utf-8',
}).trim()
check('单应用已初始化本地 Git 仓库', fs.existsSync(singleGitDir))
check('单应用已配置 husky hooks 路径', singleGitHooksPath === '.husky')
const singleCommitCount = execSync('git rev-list --count --all', {
  cwd: path.join(singleRoot, 'real-single'),
  encoding: 'utf-8',
}).trim()
check('单应用不自动创建初始提交', singleCommitCount === '0')

const realSingleReadme = fs.readFileSync(path.join(singleRoot, 'real-single/README.md'), 'utf-8')
check(
  '单应用 README 精简',
  realSingleReadme.split('\n').length <= 30 &&
    realSingleReadme.includes('AGENTS.md') &&
    !realSingleReadme.includes('技术栈与功能集成'),
)
check(
  '功能目录无 README 残留',
  [
    'src/stores/README.md',
    'src/theme/README.md',
    'src/i18n/README.md',
    'src/router/README.md',
    'src/utils/request/README.md',
  ].every((relative) => !fs.existsSync(path.join(singleRoot, 'real-single', relative))),
)

// ─────────── 4. 实际 Monorepo 创建流程 ───────────
const { createProjectStructure } = await import('../modules/create-monorepo/index.js')
const realRoot = path.join(outRoot, 'real-mono')
fs.removeSync(realRoot)
fs.ensureDirSync(realRoot)
const originalCwd = process.cwd()
try {
  process.chdir(realRoot)
  await createProjectStructure({
    projectName: 'real-mono',
    linter: 'oxc',
    globalFeatures: ['vueRouter', 'pinia', 'axios'],
    globalStyleTools: ['tailwindcss'],
    appUISelections: { pc: 'antdv-next', h5: 'vant' },
    appProSelections: { pc: true, h5: false },
  })
} finally {
  process.chdir(originalCwd)
}
const realAgents = fs.readFileSync(path.join(realRoot, 'real-mono/AGENTS.md'), 'utf-8')
check('实际 Monorepo 生成 AGENTS.md', realAgents.includes('## 0. 强制规则'))
const realRootPkg = fs.readJsonSync(path.join(realRoot, 'real-mono/package.json'))
check(
  'Monorepo 根 scripts 顺序统一',
  JSON.stringify(Object.keys(realRootPkg.scripts)) ===
    JSON.stringify([
      'lint',
      'lint:fix',
      'lint:style',
      'format',
      'format:fix',
      'format:install',
      'sync:types',
      'prepare',
      'clean',
    ]),
)
check('实际 Monorepo 根依赖含 vite', Boolean(realRootPkg.devDependencies?.vite))
check(
  'Monorepo 根注册首次格式化',
  realRootPkg.scripts['format:install'] === 'node scripts/format-on-install.mjs' &&
    realRootPkg.scripts.prepare.includes('format:install'),
)
check(
  'Monorepo 根保留首次格式化标记',
  fs.existsSync(path.join(realRoot, 'real-mono/.vue-install/format-pending')),
)
check(
  'Monorepo 根 sync:types 脚本已抽离',
  realRootPkg.scripts['sync:types'] === 'node scripts/sync-dts.mjs' &&
    realRootPkg.scripts.lint.includes('pnpm sync:types'),
)
const realMonoPcIndex = fs.readFileSync(
  path.join(realRoot, 'real-mono/apps/pc/index.html'),
  'utf-8',
)
check(
  'Monorepo 子应用注入浏览器兼容提示',
  realMonoPcIndex.includes('<!-- browser-support:start -->') &&
    realMonoPcIndex.includes('当前浏览器版本过低') &&
    realMonoPcIndex.includes('"firefox":128'),
)

const realPcPkg = fs.readJsonSync(path.join(realRoot, 'real-mono/apps/pc/package.json'))
check(
  'Monorepo 子应用 scripts 顺序统一',
  JSON.stringify(Object.keys(realPcPkg.scripts)) ===
    JSON.stringify([
      'dev',
      'build',
      'preview',
      'lint',
      'lint:style',
      'format',
      'format:fix',
      'sync:types',
    ]),
)
check(
  'Monorepo 子应用 sync:types 脚本已抽离',
  realPcPkg.scripts['sync:types'] === 'node ../../scripts/sync-dts.mjs' &&
    realPcPkg.scripts.build.includes('pnpm sync:types'),
)

const monoGitDir = path.join(realRoot, 'real-mono/.git')
const monoGitHooksPath = execSync('git config --get core.hooksPath', {
  cwd: path.join(realRoot, 'real-mono'),
  encoding: 'utf-8',
}).trim()
check('Monorepo 已初始化本地 Git 仓库', fs.existsSync(monoGitDir))
check('Monorepo 已配置 husky hooks 路径', monoGitHooksPath === '.husky')
const monoCommitCount = execSync('git rev-list --count --all', {
  cwd: path.join(realRoot, 'real-mono'),
  encoding: 'utf-8',
}).trim()
check('Monorepo 不自动创建初始提交', monoCommitCount === '0')
const realPcViteConfig = fs.readFileSync(
  path.join(realRoot, 'real-mono/apps/pc/vite.config.ts'),
  'utf-8',
)
check(
  'Monorepo 子应用 vite.config 使用 import.meta.dirname',
  !realPcViteConfig.includes('__dirname') && realPcViteConfig.includes('import.meta.dirname'),
)
const realSinglePkg = fs.readJsonSync(path.join(singleRoot, 'real-single/package.json'))
check(
  '单应用 scripts 顺序统一',
  JSON.stringify(Object.keys(realSinglePkg.scripts)) ===
    JSON.stringify([
      'dev',
      'build',
      'preview',
      'lint',
      'lint:fix',
      'lint:style',
      'format',
      'format:fix',
      'format:install',
      'sync:types',
      'prepare',
      'clean',
    ]),
)
check(
  '单应用注册首次格式化',
  realSinglePkg.scripts['format:install'] === 'node scripts/format-on-install.mjs' &&
    realSinglePkg.scripts.prepare.includes('format:install'),
)
check(
  '单应用保留首次格式化标记',
  fs.existsSync(path.join(singleRoot, 'real-single/.vue-install/format-pending')),
)
check(
  '单应用 sync:types 脚本已抽离',
  realSinglePkg.scripts['sync:types'] === 'node scripts/sync-dts.mjs' &&
    realSinglePkg.scripts.build.includes('pnpm sync:types'),
)

const realPcAppVue = fs.readFileSync(path.join(realRoot, 'real-mono/apps/pc/src/App.vue'), 'utf-8')
check(
  '实际 Monorepo 子应用 ConfigProvider 顺序',
  realPcAppVue.includes('<a-config-provider') &&
    realPcAppVue.indexOf('<a-config-provider') < realPcAppVue.indexOf('<ProComponentProvider'),
)
check(
  '实际 Monorepo 应用边界',
  realAgents.includes('### Monorepo 约束') && realAgents.includes('apps/pc'),
)
check('实际 Monorepo UI 归属', realAgents.includes('pc：Antdv Next；h5：Vant 4'))
check('实际 Monorepo Pro 标记', realAgents.includes('### Pro 高级组件'))
check('实际 Monorepo 根命令', realAgents.includes('pnpm -w lint'))
check('实际 Monorepo 无占位符', !realAgents.includes('{{'))

const realReadme = fs.readFileSync(path.join(realRoot, 'real-mono/README.md'), 'utf-8')
check(
  'Monorepo README 精简',
  realReadme.split('\n').length <= 40 &&
    realReadme.includes('AGENTS.md') &&
    realReadme.includes('pnpm -w lint') &&
    !realReadme.includes('技术栈与功能集成'),
)

// ─────────── 5. 实际无功能 Monorepo ───────────
const emptyMonoRoot = path.join(outRoot, 'real-mono-empty')
fs.removeSync(emptyMonoRoot)
fs.ensureDirSync(emptyMonoRoot)
try {
  process.chdir(emptyMonoRoot)
  await createProjectStructure({
    projectName: 'real-mono-empty',
    linter: 'oxc',
    globalFeatures: [],
    globalStyleTools: [],
    appUISelections: { pc: 'none', h5: 'none' },
  })
} finally {
  process.chdir(originalCwd)
}
const emptyMonoAgents = fs.readFileSync(
  path.join(emptyMonoRoot, 'real-mono-empty/AGENTS.md'),
  'utf-8',
)
check('无功能 Monorepo 仍生成 AGENTS.md', emptyMonoAgents.includes('## 0. 强制规则'))
check('无功能 Monorepo 提示未集成模块', emptyMonoAgents.includes('本项目未集成可选功能模块'))
check('无功能 Monorepo 无路由规则', !emptyMonoAgents.includes('### 路由（Vue Router）'))

// ─────────── 6. 命令文案与实际根脚本一致 ───────────
check(
  '单应用 AGENTS 使用 pnpm lint/build',
  full.includes('`pnpm lint`') && full.includes('`pnpm build`'),
)
check(
  'Monorepo AGENTS 使用子应用构建命令',
  realAgents.includes('`pnpm -w lint`') && realAgents.includes('`pnpm -F <app> build`'),
)
const featuresDoc = fs.readFileSync(path.join(repoRoot, 'docs/guide/features.md'), 'utf-8')
check(
  'Monorepo 文档不再使用根 pnpm dev',
  featuresDoc.includes('pnpm -F ./apps/pc dev') && !/^pnpm dev$/m.test(featuresDoc),
)

// ─────────── 汇总 ───────────
const failed = results.filter((item) => !item.ok)
console.log(`\nAGENTS.md 验收：${results.length - failed.length} 通过 / ${failed.length} 失败`)
if (failed.length > 0) process.exit(1)
