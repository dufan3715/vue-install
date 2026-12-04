/**
 * @file AGENTS.md 规范文档生成器
 * @description
 * 组合静态规范模板与项目上下文（技术栈、目录、已选功能、Monorepo 等），
 * 为 vue-install 创建的项目生成完整的 AGENTS.md 行为规范。
 */
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const TEMPLATE_DIR = path.join(__dirname, 'agent-templates')

/** UI 库显示名称 */
const UI_LABELS = {
  'ant-design-vue': 'Ant Design Vue 4',
  'antdv-next': 'Antdv Next',
  'antdv-next-mobile': 'Antdv Next Mobile',
  '@antdv-next/mobile': 'Antdv Next Mobile',
  'element-plus': 'Element Plus',
  vant: 'Vant 4',
}

/** 样式工具显示名称 */
const STYLE_LABELS = {
  tailwindcss: 'Tailwind CSS v4',
  less: 'Less',
  sass: 'Sass/SCSS',
}

/**
 * 读取规则模板
 * @param {string} name - 规则文件名（不含扩展名）
 * @returns {string} 模板内容
 */
function readRule(name) {
  return fs.readFileSync(path.join(TEMPLATE_DIR, 'rules', `${name}.md`), 'utf-8').trim()
}

/**
 * 归一化 UI 库标识
 * @param {string} uiLibrary - UI 库标识
 * @returns {string} 归一化后的标识
 */
function normalizeUI(uiLibrary) {
  return uiLibrary === 'antdv-next-mobile' ? '@antdv-next/mobile' : uiLibrary
}

/**
 * 获取 UI 库显示名称
 * @param {string} uiLibrary - UI 库标识
 * @returns {string} 显示名称
 */
function uiLabel(uiLibrary) {
  if (!uiLibrary) return ''
  return UI_LABELS[normalizeUI(uiLibrary)] || uiLibrary
}

/**
 * 提取功能 key 集合（兼容字符串与 { key } 对象）
 * @param {Array<string|{key: string}>} features - 功能列表
 * @returns {Set<string>} 功能 key 集合
 */
function featureSet(features = []) {
  return new Set(features.map((item) => (typeof item === 'string' ? item : item.key)))
}

/**
 * 构建项目结构说明
 * @param {object} context - 上下文
 * @returns {string} Markdown 结构段
 */
function buildStructure({ apps = [], features = [] }) {
  const has = featureSet(features)
  const isMonorepo = apps.length > 0

  if (isMonorepo) {
    const appLines = apps
      .map(
        (app, index) =>
          `│   ${index === apps.length - 1 ? '└──' : '├──'} ${app.name.padEnd(6)}# ${app.dir}（UI：${uiLabel(app.ui) || '未使用'}）`,
      )
      .join('\n')
    return `项目采用 pnpm workspace 管理，应用代码与共享代码严格分离。

\`\`\`text
.
├── apps/
${appLines}
├── shared/           # 跨应用共享代码（无 UI/路由依赖）
├── scripts/          # 仓库脚本（自动导入同步等）
├── pnpm-workspace.yaml
├── AGENTS.md
└── package.json
\`\`\``
  }

  const lines = ['```text', '.', '├── src/']
  const dirs = [
    ['components/', '跨页面复用组件（按需创建）'],
    ['hooks/', '组合式函数（有状态逻辑）'],
    ['utils/', '纯函数工具（请求封装、格式化等）'],
    ['views/', '页面（目录 camelCase，入口 index.vue，接口在 api/index.ts）'],
  ]
  if (has.has('axios'))
    dirs.splice(0, 0, ['api/', '全局通用接口（页面接口放 views/<camelCase>/api/）'])
  if (has.has('vue-router')) dirs.splice(1, 0, ['router/', '路由、守卫与自动路由类型'])
  if (has.has('pinia')) dirs.push(['stores/', 'Pinia 状态（跨页面共享）'])
  if (has.has('vue-i18n')) dirs.push(['i18n/', '国际化资源与初始化'])
  if (has.has('theme')) dirs.push(['theme/', '主题系统与切换逻辑'])
  dirs.push(['assets/', '静态资源与全局样式'])

  for (const [name, desc] of dirs) {
    lines.push(`│   ├── ${name.padEnd(18)}# ${desc}`)
  }
  lines.push('│   ├── App.vue')
  lines.push('│   └── main.ts')
  lines.push(`├── ${'scripts/'.padEnd(18)}# 自动导入同步等仓库脚本`)
  lines.push('├── public/')
  lines.push('├── AGENTS.md')
  lines.push('└── package.json')
  lines.push('```')
  return `单应用结构（Vite + Vue 3 + TypeScript）：

${lines.join('\n')}`
}

/**
 * 构建技术栈说明
 * @param {object} context - 上下文
 * @returns {string} Markdown 列表
 */
function buildTechStack({
  linter = 'oxc',
  uiLibrary,
  apps = [],
  styleTools = [],
  jsx = false,
  pro = false,
  features = [],
}) {
  const isMonorepo = apps.length > 0
  const has = featureSet(features)
  const lines = [
    '- **框架**：Vue 3.5+（Composition API）+ TypeScript（strict）+ Vite 8',
    '- **运行环境**：Node.js >= 22.22.2；包管理器 pnpm',
  ]

  lines.push(
    linter === 'eslint'
      ? '- **代码规范**：ESLint 10 + Prettier + Stylelint（`pnpm lint` / `pnpm format`）'
      : '- **代码规范**：Oxlint + Oxfmt + Stylelint（`pnpm lint` / `pnpm format`）',
  )

  const uiText = isMonorepo
    ? apps.map((app) => `${app.name}：${uiLabel(app.ui) || '未使用'}`).join('；')
    : uiLabel(uiLibrary) || '未使用 UI 组件库'
  lines.push(`- **UI 组件库**：${uiText}`)

  const styleText =
    styleTools.length > 0
      ? styleTools.map((tool) => STYLE_LABELS[tool] || tool).join(' + ')
      : '原生 CSS（scoped）'
  lines.push(`- **样式方案**：${styleText}`)

  const capabilities = []
  if (has.has('vue-router')) capabilities.push('Vue Router')
  if (has.has('pinia')) capabilities.push('Pinia')
  if (has.has('axios')) capabilities.push('Axios')
  if (has.has('vue-i18n')) capabilities.push('vue-i18n')
  if (has.has('theme')) capabilities.push('Theme')
  if (jsx) capabilities.push('JSX/TSX')
  if (pro) capabilities.push('Pro 高级组件')
  lines.push(
    `- **已集成能力**：${capabilities.length > 0 ? capabilities.join('、') : '无（按需添加）'}`,
  )

  if (isMonorepo) {
    lines.push('- **Monorepo**：pnpm workspace；`apps/*` 为独立应用，`shared/*` 为跨应用共享代码')
  }
  return lines.join('\n')
}

/**
 * 构建 skills 索引段
 * @param {object} context - 上下文
 * @returns {string} Markdown 段
 */
function buildSkills({ skillRows = [], apps = [] }) {
  const isMonorepo = apps.length > 0
  if (skillRows.length === 0) {
    return '本项目未集成可选功能模块；仍须遵守本文件的通用规范。'
  }

  const header = isMonorepo
    ? '各功能的 API 速查、行为契约与典型用法存放在对应子应用的 `.agents/skills/` 下，按需查阅：'
    : '各功能的 API 速查、行为契约与典型用法存放在 `.agents/skills/`，按需查阅：'

  const rows = skillRows.map((row) => {
    const defaultApps = apps.map((app) => app.name)
    const ownerApps = row.ownerApps?.length > 0 ? row.ownerApps : defaultApps
    const docPath = isMonorepo
      ? ownerApps.map((app) => `\`apps/${app}/.agents/skills/${row.key}/SKILL.md\``).join(' / ')
      : `\`.agents/skills/${row.key}/SKILL.md\``
    const scope = row.scope || defaultApps.join(' / ')
    return `| ${row.label} | \`${row.dir}\`${isMonorepo ? ` | ${scope}` : ''} | ${docPath} |`
  })
  const separator = isMonorepo ? '| --- | --- | --- | --- |' : '| --- | --- | --- |'

  return `${header}

| 功能 | 源码目录${isMonorepo ? ' | 适用应用' : ''} | 文档 |
${separator}
${rows.join('\n')}

> skill 与代码行为不一致时，以 skill 为准并同步修正实现或文档。`
}

/**
 * 构建质量门禁命令表
 * @param {object} context - 上下文
 * @returns {string} Markdown 表格
 */
function buildCommands({ apps = [] }) {
  if (apps.length > 0) {
    return `| 目的 | 命令 |
| --- | --- |
| 安装依赖 | \`pnpm install\` |
| 全仓代码检查 | \`pnpm -w lint\` |
| 全仓格式检查 | \`pnpm -w format\` |
| 全仓格式修复 | \`pnpm -w format:fix\` |
| 子应用开发 | \`pnpm -F <app> dev\` |
| 子应用构建 | \`pnpm -F <app> build\` |`
  }
  return `| 目的 | 命令 |
| --- | --- |
| 安装依赖 | \`pnpm install\` |
| 代码检查 | \`pnpm lint\` |
| 格式检查 | \`pnpm format\` |
| 格式修复 | \`pnpm format:fix\` |
| 类型检查 + 构建 | \`pnpm build\` |
| 本地开发 | \`pnpm dev\` |`
}

/**
 * 构建条件模块规则段
 * @param {object} context - 上下文
 * @returns {string} Markdown 段
 */
function buildFeatureRules({ features = [], styleTools = [], uiLibrary, apps = [] }) {
  const has = featureSet(features)
  const rules = []

  if (has.has('vue-router')) rules.push(readRule('router'))
  if (has.has('pinia')) rules.push(readRule('pinia'))
  if (has.has('axios')) rules.push(readRule('axios'))
  if (has.has('vue-i18n')) rules.push(readRule('i18n'))
  if (has.has('theme')) rules.push(readRule('theme'))

  const hasUI = Boolean(uiLibrary) || apps.some((app) => app.ui)
  if (hasUI) {
    const uiText =
      apps.length > 0
        ? apps.map((app) => `${app.name}：${uiLabel(app.ui) || '未使用'}`).join('；')
        : uiLabel(uiLibrary)
    rules.push(readRule('ui').replace('{{UI_LIBRARY}}', uiText))
  }

  if (styleTools.includes('tailwindcss')) rules.push(readRule('style-tailwind'))
  if (styleTools.includes('less')) rules.push(readRule('style-less'))
  if (styleTools.includes('sass')) rules.push(readRule('style-sass'))

  if (rules.length === 0) {
    return '本项目未集成路由、状态管理、网络请求、国际化、主题、样式工具或 UI 组件库；按需引入时仍须遵守本文件通用规范。'
  }
  return rules.join('\n\n')
}

/**
 * 生成完整 AGENTS.md 内容
 * @param {object} options - 生成参数
 * @param {string} options.projectName - 项目名称
 * @param {object} [options.cliInfo] - 脚手架信息
 * @param {Array<string|{key: string, apps: string[]}>} [options.features] - 已安装功能
 * @param {Array<{key: string, label: string, dir: string, scope?: string}>} [options.skillRows] - skills 索引
 * @param {Array<{name: string, dir: string, ui?: string}>} [options.apps] - monorepo 子应用
 * @param {string} [options.linter] - 代码规范
 * @param {string} [options.uiLibrary] - 单应用 UI 库
 * @param {string[]} [options.styleTools] - 样式工具
 * @param {boolean} [options.jsx] - 是否启用 JSX
 * @param {boolean} [options.pro] - 是否安装 Pro 组件
 * @returns {string} Markdown 内容
 */
export function buildAgentsMarkdown({
  projectName,
  cliInfo,
  features = [],
  skillRows = [],
  apps = [],
  linter = 'oxc',
  uiLibrary,
  styleTools = [],
  jsx = false,
  pro = false,
}) {
  const isMonorepo = apps.length > 0
  const cliLine = cliInfo
    ? `由 [${cliInfo.name}](https://www.npmjs.com/package/${cliInfo.name}) \`v${cliInfo.version}\` 初始化创建。`
    : ''

  const replacements = {
    PROJECT_NAME: projectName,
    CLI_LINE: cliLine,
    STRUCTURE: buildStructure({ apps, features }),
    MONOREPO_RULES: isMonorepo ? readRule('monorepo') : '',
    TECH_STACK: buildTechStack({ linter, uiLibrary, apps, styleTools, jsx, pro, features }),
    FEATURE_RULES: buildFeatureRules({ features, styleTools, uiLibrary, apps }),
    PRO_RULES: pro ? readRule('pro') : '',
    COMMANDS: buildCommands({ apps }),
    SKILLS: buildSkills({ skillRows, apps }),
    SKILLS_GLOB: isMonorepo ? '`apps/<app>/.agents/skills/*`' : '`.agents/skills/*`',
    LINT_COMMAND: isMonorepo ? '`pnpm -w lint`' : '`pnpm lint`',
    BUILD_COMMAND: isMonorepo ? '`pnpm -F <app> build`' : '`pnpm build`',
  }

  let content = fs.readFileSync(path.join(TEMPLATE_DIR, 'AGENTS.md'), 'utf-8')
  for (const [key, value] of Object.entries(replacements)) {
    content = content.split(`{{${key}}}`).join(value)
  }

  // 条件段为空时清理占位与多余空行
  content = content.replace(/\n{3,}/g, '\n\n').trimEnd()
  return `${content}\n`
}

export { featureSet }
