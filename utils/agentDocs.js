/**
 * @file AI 工具文档生成工具（AGENTS.md + skills）
 * @description
 * 功能模块文档不再随模板散落在 src 内，改为两层结构：
 * - 项目根 AGENTS.md：结构、实现、命名、复用、注释、质量门禁等完整规范 + skills 索引
 * - .agents/skills/<feature>/SKILL.md：单功能 API 速查与行为契约（按需生成，选了才装）
 */
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { buildAgentsMarkdown } from './agentRules.js'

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
  const registry = SKILL_REGISTRY[featureValue]
  if (!registry) return

  // Monorepo 子应用安装时，索引写入仓库根 AGENTS.md
  let agentsPath = path.join(targetDir, 'AGENTS.md')
  let workspaceRoot = null
  if (!fs.existsSync(agentsPath)) {
    let currentDir = path.resolve(targetDir)
    while (true) {
      const parentDir = path.dirname(currentDir)
      if (parentDir === currentDir) break
      if (fs.existsSync(path.join(parentDir, 'pnpm-workspace.yaml'))) {
        const rootAgents = path.join(parentDir, 'AGENTS.md')
        if (fs.existsSync(rootAgents)) {
          agentsPath = rootAgents
          workspaceRoot = parentDir
        }
        break
      }
      currentDir = parentDir
    }
  }
  if (!fs.existsSync(agentsPath)) return

  const content = fs.readFileSync(agentsPath, 'utf-8')
  const appName = workspaceRoot
    ? path.relative(workspaceRoot, path.resolve(targetDir)).replace(/\\/g, '/').split('/')[1]
    : null
  const isMonorepo = content.includes('| 适用应用 |')
  const docPath =
    isMonorepo && appName
      ? `apps/${appName}/.agents/skills/${featureValue}/SKILL.md`
      : `.agents/skills/${featureValue}/SKILL.md`

  if (content.includes(docPath)) return

  const row = isMonorepo
    ? `| ${registry.label} | \`${registry.dir}\` | ${appName || '全局'} | \`${docPath}\` |`
    : `| ${registry.label} | \`${registry.dir}\` | \`${docPath}\` |`

  const lines = content.split('\n')
  const headingIndex = lines.findIndex((line) => /^##\s+.*skills 索引/i.test(line))

  if (headingIndex === -1) {
    // 没有 skills 小节时新建，避免把行塞进文件里最后一个无关表格
    const separator = lines.length > 0 && lines[lines.length - 1] === '' ? '' : '\n'
    lines.push(
      ...`${separator}## 15. 功能模块速查（skills 索引）\n\n| 功能 | 源码目录${isMonorepo ? ' | 适用应用' : ''} | 文档 |\n| --- | --- |${isMonorepo ? ' --- | --- |' : ' --- |'}\n${row}\n`.split(
        '\n',
      ),
    )
    fs.writeFileSync(agentsPath, lines.join('\n'))
    return
  }

  // 找到 skills 小节的第一个表格；没有表格则补一个
  let tableStart = -1
  for (let i = headingIndex + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) break
    if (/^\|/.test(lines[i])) {
      tableStart = i
      break
    }
  }

  if (tableStart === -1) {
    const insertAt = headingIndex + 1
    const table = [
      '',
      `| 功能 | 源码目录${isMonorepo ? ' | 适用应用' : ''} | 文档 |`,
      `| --- | --- |${isMonorepo ? ' --- | --- |' : ' --- |'}`,
      row,
      '',
    ]
    lines.splice(insertAt, 0, ...table)
    fs.writeFileSync(agentsPath, lines.join('\n'))
    return
  }

  // 定位 skills 表格最后一行（连续 | 行）
  let insertAt = tableStart
  for (let i = tableStart; i < lines.length; i++) {
    if (!/^\|/.test(lines[i])) break
    if (!/^\|---/.test(lines[i])) insertAt = i + 1
  }
  lines.splice(insertAt, 0, row)
  fs.writeFileSync(agentsPath, lines.join('\n'))
}

/**
 * 生成项目根 AGENTS.md（AI 工具的完整行为规范）
 * @param {string} targetDir - 目标项目根目录
 * @param {object} options - 生成选项
 * @param {string} options.projectName - 项目名称
 * @param {Array<string|{key: string, apps: string[]}>} options.features - 已选功能标识；
 *   字符串为全局功能（SKILL_SOURCES 的 key），对象形态用于指定归属子应用（如 ui-layout 仅部分 app 安装）
 * @param {object} [options.cliInfo] - 脚手架信息（name/version）
 * @param {Array<{name: string, dir: string, ui?: string}>} [options.apps] - monorepo 子应用清单；单应用不传
 * @param {string} [options.linter] - 代码规范（oxc | eslint）
 * @param {string} [options.uiLibrary] - 单应用使用的 UI 库
 * @param {string[]} [options.styleTools] - 样式工具（tailwindcss/less/sass）
 * @param {boolean} [options.jsx] - 是否启用 JSX
 * @param {boolean} [options.pro] - 是否安装 Pro 高级组件
 */
export function generateAgentsMd(
  targetDir,
  {
    projectName,
    features = [],
    cliInfo,
    apps,
    linter = 'oxc',
    uiLibrary,
    styleTools = [],
    jsx = false,
    pro = false,
  },
) {
  const isMonorepo = Array.isArray(apps) && apps.length > 0

  // 将功能标识转换为 skills 索引行（只收录已登记 skill 的功能）
  const skillRows = features
    .map((f) => (typeof f === 'string' ? { key: f, apps: null } : f))
    .filter((f) => SKILL_REGISTRY[f.key])
    .map((f) => {
      const { label, dir } = SKILL_REGISTRY[f.key]
      const ownerApps = isMonorepo
        ? f.apps && f.apps.length > 0
          ? f.apps
          : apps.map((app) => app.name)
        : []
      const scope =
        isMonorepo && f.apps
          ? f.apps.join(' / ')
          : isMonorepo
            ? apps.map((a) => a.name).join(' / ')
            : ''
      return { key: f.key, label, dir, scope, ownerApps }
    })

  const content = buildAgentsMarkdown({
    projectName,
    cliInfo,
    features,
    skillRows,
    apps,
    linter,
    uiLibrary,
    styleTools,
    jsx,
    pro,
  })

  fs.writeFileSync(path.join(targetDir, 'AGENTS.md'), content)
}
