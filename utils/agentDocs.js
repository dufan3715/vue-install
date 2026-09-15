/**
 * @file AI 工具文档生成工具（AGENTS.md + skills）
 * @description
 * 功能模块文档不再随模板散落在 src 内，改为两层结构：
 * - 项目根 AGENTS.md：技术栈总览 + skills 索引 + JSDoc 注释规范
 * - .agents/skills/<feature>/SKILL.md：单功能 API 速查与行为契约（按需生成，选了才装）
 */
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** CLI 仓库内 SKILL.md 源目录（create-features/<feature>/ 或 create-ui/） */
const SKILL_SOURCES = {
  axios: path.join(__dirname, '../modules/create-features/axios/SKILL.md'),
  pinia: path.join(__dirname, '../modules/create-features/pinia/SKILL.md'),
  'vue-router': path.join(__dirname, '../modules/create-features/vue-router/SKILL.md'),
  theme: path.join(__dirname, '../modules/create-features/theme/SKILL.md'),
  'vue-i18n': path.join(__dirname, '../modules/create-features/vue-i18n/SKILL.md'),
  'ui-layout': path.join(__dirname, '../modules/create-ui/SKILL.md'),
}

/**
 * skill 索引表条目（用于 AGENTS.md 渲染）
 * key 与 SKILL_SOURCES 对应；label 为功能中文名；dir 为源码目录
 */
const SKILL_REGISTRY = {
  axios: { label: 'Axios 请求封装', dir: 'src/utils/request' },
  pinia: { label: 'Pinia 状态管理', dir: 'src/stores' },
  'vue-router': { label: 'Vue Router 路由', dir: 'src/router' },
  theme: { label: 'Theme 主题切换', dir: 'src/theme' },
  'vue-i18n': { label: 'Vue I18n 国际化', dir: 'src/i18n' },
  'ui-layout': { label: 'Layout 布局组件', dir: 'src/components/Layout' },
}

/**
 * 安装单个功能 skill 文档到目标项目
 * SKILL.md 源不存在时静默跳过（功能未提供 skill 时不应阻断安装流程）
 * @param {string} targetDir - 目标项目目录
 * @param {string} featureValue - 功能标识（SKILL_SOURCES 的 key）
 */
export function installSkillDoc(targetDir, featureValue) {
  const source = SKILL_SOURCES[featureValue]
  if (!source || !fs.existsSync(source)) return

  const dest = path.join(targetDir, '.agents/skills', featureValue)
  fs.ensureDirSync(dest)
  fs.copySync(source, path.join(dest, 'SKILL.md'))
}

/**
 * 移除目标项目的功能 skill 文档（与功能目录的卸载保持一致）
 * @param {string} targetDir - 目标项目目录
 * @param {string} featureValue - 功能标识
 */
export function uninstallSkillDoc(targetDir, featureValue) {
  fs.removeSync(path.join(targetDir, '.agents/skills', featureValue))
}

/**
 * 向项目根 AGENTS.md 的 skills 索引表追加一行
 * AGENTS.md 不存在时只落 skill 文件，不创建索引文件（独立安装进旧项目的常见形态）
 * @param {string} targetDir - 目标项目目录
 * @param {string} featureValue - 功能标识
 */
export function appendSkillIndex(targetDir, featureValue) {
  const agentsPath = path.join(targetDir, 'AGENTS.md')
  if (!fs.existsSync(agentsPath)) return

  const registry = SKILL_REGISTRY[featureValue]
  if (!registry) return

  const content = fs.readFileSync(agentsPath, 'utf-8')
  if (content.includes(`.agents/skills/${featureValue}/SKILL.md`)) return

  // 对齐已有表格列结构（区分单应用 3 列与 monorepo 4 列）
  const isMonorepo = content.includes('| 适用应用 |')
  const row = isMonorepo
    ? `| ${registry.label} | \`${registry.dir}\` | 全局 | \`.agents/skills/${featureValue}/SKILL.md\` |`
    : `| ${registry.label} | \`${registry.dir}\` | \`.agents/skills/${featureValue}/SKILL.md\` |`

  // 追加到 skills 索引表（或文件中最后一个表格）的末行之后，跳过表头与 |---| 分隔行
  const lines = content.split('\n')
  let insertAt = -1
  for (let i = 0; i < lines.length; i++) {
    if (/^\|/.test(lines[i]) && !/^\|---/.test(lines[i])) {
      insertAt = i + 1
    }
  }
  if (insertAt === -1) {
    // 无表格时追加到文件末尾
    lines.push('', row)
  } else {
    lines.splice(insertAt, 0, row)
  }
  fs.writeFileSync(agentsPath, lines.join('\n'))
}

/**
 * 生成项目根 AGENTS.md（AI 工具的结构化总览）
 * @param {string} targetDir - 目标项目根目录
 * @param {object} options - 生成选项
 * @param {string} options.projectName - 项目名称
 * @param {Array<string|{key: string, apps: string[]}>} options.features - 已选功能标识；
 *   字符串为全局功能（SKILL_SOURCES 的 key），对象形态用于指定归属子应用（如 ui-layout 仅部分 app 安装）
 * @param {object} [options.cliInfo] - 脚手架信息（name/version）
 * @param {Array<{name: string, dir: string}>} [options.apps] - monorepo 子应用清单；单应用不传
 */
export function generateAgentsMd(targetDir, { projectName, features = [], cliInfo, apps }) {
  const isMonorepo = Array.isArray(apps) && apps.length > 0
  const cliLine = cliInfo
    ? `由 [${cliInfo.name}](https://www.npmjs.com/package/${cliInfo.name}) \`v${cliInfo.version}\` 初始化创建。`
    : ''

  const skillRows = features
    .map((f) => (typeof f === 'string' ? { key: f, apps: null } : f))
    .filter((f) => SKILL_REGISTRY[f.key])
    .map((f) => {
      const { label, dir } = SKILL_REGISTRY[f.key]
      const scope =
        isMonorepo && f.apps
          ? ` | ${f.apps.join(' / ')}`
          : isMonorepo
            ? ` | ${apps.map((a) => a.name).join(' / ')}`
            : ''
      return `| ${label} | \`${dir}\`${scope} | \`.agents/skills/${f.key}/SKILL.md\` |`
    })

  const skillsSection =
    skillRows.length > 0
      ? `## 功能模块速查（skills 索引）

各功能的 API 速查、行为契约与典型用法按功能存放在 \`.agents/skills/\`，按需查阅：

| 功能 | 源码目录${isMonorepo ? ' | 适用应用' : ''} | 文档 |
|---|---|${isMonorepo ? '---|' : ''}---|
${skillRows.join('\n')}`
      : `## 功能模块速查（skills 索引）

本项目未集成脚手架功能模块。`

  const structureSection = isMonorepo
    ? `## 项目结构

\`\`\`
.
├── apps/
${apps.map((a) => `│   ├── ${a.name.padEnd(6)}# ${a.name} 子应用（${a.dir}）`).join('\n')}
├── shared/           # 共享代码
└── AGENTS.md
\`\`\``
    : `## 项目结构

标准 Vite + Vue 3 + TypeScript SPA，源码在 \`src/\`，功能模块目录见下方速查表。`

  const content = `# ${projectName}

> 本文件面向 AI 编码工具（与人类协作者）的结构化项目文档。${cliLine}

## 技术栈

- Vue 3 + TypeScript + Vite
- 代码内注释遵循 JSDoc 规范（见文末「注释规范」），各功能的行为边界以源码 JSDoc 为最终依据

${structureSection}

${skillsSection}

## 注释规范（JSDoc）

- 只标注代码的职责与行为（做什么、行为边界），不写实现动机与改动历史；
- 函数/类型/模块统一使用 \`/** */\`：首行摘要 + \`@description\` 详细行为 + \`@param\` / \`@returns\`；
- 存在降级或默认行为的 API，在 JSDoc 中以行为陈述方式标明边界（如「未提供时回退模块级兜底」）；
- 行内注释仅用于非显而易见的局部逻辑，置于被说明代码上方。
`

  fs.writeFileSync(path.join(targetDir, 'AGENTS.md'), content)
}
