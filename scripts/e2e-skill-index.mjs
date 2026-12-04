/**
 * F15：appendSkillIndex 必须写入 skills 索引表，而不是文件最后一个表格
 * 用法：node scripts/e2e-skill-index.mjs
 */
import fs from 'fs-extra'
import os from 'os'
import path from 'path'

const { appendSkillIndex } = await import('../utils/agentDocs.js')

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

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'f15-skill-'))
const write = (dir, content) => {
  fs.ensureDirSync(dir)
  fs.outputFileSync(path.join(dir, 'AGENTS.md'), content)
}
const read = (dir) => fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf-8')

// 1. 已有 skills 表，且 skills 表后还有其他表：必须插入 skills 表内
const single = path.join(root, 'single')
write(
  single,
  `# AGENTS

## 14. 其他表
| A | B |
| --- | --- |
| a | b |

## 15. 功能模块速查（skills 索引）

| 功能 | 源码目录 | 文档 |
| --- | --- | --- |
| Pinia 状态管理 | \`src/stores\` | \`.agents/skills/pinia/SKILL.md\` |

## 16. 尾部表
| C | D |
| --- | --- |
| c | d |
`,
)
appendSkillIndex(single, 'axios')
const singleContent = read(single)
check(
  'skills 行插入 skills 表内',
  singleContent.includes(
    '| Axios 请求封装 | `src/utils/request` | `.agents/skills/axios/SKILL.md` |',
  ),
)
check(
  '不污染尾部表',
  singleContent.indexOf('.agents/skills/axios/SKILL.md') < singleContent.indexOf('## 16. 尾部表'),
)
check(
  '不污染非 skills 表格',
  singleContent.indexOf('| A | B |') < singleContent.indexOf('.agents/skills/axios/SKILL.md'),
)

// 2. Monorepo 子应用：向上找根 AGENTS，写入 apps/<app> 路径
const monoRoot = path.join(root, 'mono')
const appDir = path.join(monoRoot, 'apps/pc')
fs.outputFileSync(path.join(monoRoot, 'pnpm-workspace.yaml'), "packages:\n  - 'apps/*'\n")
write(
  monoRoot,
  `# AGENTS

## 15. 功能模块速查（skills 索引）

| 功能 | 源码目录 | 适用应用 | 文档 |
| --- | --- | --- | --- |
| Pinia 状态管理 | \`src/stores\` | pc / h5 | \`apps/pc/.agents/skills/pinia/SKILL.md\` / \`apps/h5/.agents/skills/pinia/SKILL.md\` |
`,
)
fs.ensureDirSync(appDir)
appendSkillIndex(appDir, 'axios')
const monoContent = read(monoRoot)
check(
  'Monorepo 子应用写入根 AGENTS',
  monoContent.includes(
    '| Axios 请求封装 | `src/utils/request` | pc | `apps/pc/.agents/skills/axios/SKILL.md` |',
  ),
)

// 3. 幂等
const before = monoContent
appendSkillIndex(appDir, 'axios')
check('重复追加不产生重复行', read(monoRoot) === before)

// 4. 没有 skills 小节：新建小节，不写入最后一个表格
const noSkills = path.join(root, 'no-skills')
write(
  noSkills,
  `# AGENTS

## 命令
| 目的 | 命令 |
| --- | --- |
| 构建 | pnpm build |
`,
)
appendSkillIndex(noSkills, 'theme')
const noSkillsContent = read(noSkills)
check(
  '无 skills 小节时新建小节',
  noSkillsContent.includes('## 15. 功能模块速查（skills 索引）') &&
    noSkillsContent.includes('.agents/skills/theme/SKILL.md'),
)
check(
  '无 skills 小节时不污染命令表',
  noSkillsContent.indexOf('| 构建 |') < noSkillsContent.indexOf('## 15. 功能模块速查'),
)

// 5. 有 skills 标题但无表格：补齐表格
const emptyTable = path.join(root, 'empty-table')
write(emptyTable, '# AGENTS\n\n## 15. 功能模块速查（skills 索引）\n\n')
appendSkillIndex(emptyTable, 'vue-router')
check(
  'skills 标题下无表格时补齐',
  read(emptyTable).includes('| 功能 | 源码目录 | 文档 |') &&
    read(emptyTable).includes('.agents/skills/vue-router/SKILL.md'),
)

console.log(`\nF15 验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
fs.removeSync(root)
