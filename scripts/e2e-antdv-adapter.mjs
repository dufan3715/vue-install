/**
 * F10：antdv-next adapter 只做有依据的定向改写
 * 用法：node scripts/e2e-antdv-adapter.mjs
 */
import fs from 'fs-extra'
import os from 'os'
import path from 'path'

const { rewriteAntdvImportsForAntdvNext } = await import('../utils/antdvNextAdapter.js')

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

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'f10-antdv-'))
const write = (name, content) => fs.outputFileSync(path.join(dir, name), content)
const read = (name) => fs.readFileSync(path.join(dir, name), 'utf-8')

const antdVue = `<script setup lang="ts">
import type { ItemType, MenuProps } from 'ant-design-vue'
import { GlobalOutlined } from '@ant-design/icons-vue'
// ItemType 注释保持原样
const items = [] as ItemType[]
</script>
<template>
  <a-dropdown>
    <a-button>open</a-button>
    <template #overlay><a-menu /></template>
  </a-dropdown>
</template>
`
const aliasVue = `<script setup lang="ts">
import type { ItemType as MenuItem } from 'ant-design-vue'
const items: MenuItem[] = []
</script>
<template><div /></template>
`
const unrelatedVue = `<script setup lang="ts">
const ItemType = 'user-owned'
</script>
<template><div>#overlay</div></template>
`
const unrelatedTs = `import type { ItemType } from './types'
export type X = ItemType
`
const textOnlyVue = `<template><div>#overlay</div></template>
`
for (const [name, content] of Object.entries({
  'Antd.vue': antdVue,
  'Alias.vue': aliasVue,
  'Unrelated.vue': unrelatedVue,
  'Other.ts': unrelatedTs,
  'TextOnly.vue': textOnlyVue,
})) {
  write(name, content)
}

rewriteAntdvImportsForAntdvNext(dir)
const antd = read('Antd.vue')
const alias = read('Alias.vue')
const unrelated = read('Unrelated.vue')
const other = read('Other.ts')
const textOnly = read('TextOnly.vue')

check('antd import 路径改为 antdv-next', antd.includes("from 'antdv-next'"))
check('icons 路径改为 @antdv-next/icons', antd.includes("from '@antdv-next/icons'"))
check(
  'ItemType 改为别名导入保留本地名',
  antd.includes('MenuItemType as ItemType') && antd.includes('const items = [] as ItemType[]'),
)
check('ItemType 注释不被误改', antd.includes('// ItemType 注释保持原样'))
check('Dropdown overlay 改为 popupRender', antd.includes('<template #popupRender>'))
check(
  'ItemType 别名只改导入名',
  alias.includes('MenuItemType as MenuItem') && alias.includes('const items: MenuItem[]'),
)
check('普通 ItemType 本地变量不被改写', unrelated.includes("const ItemType = 'user-owned'"))
check(
  '非 Dropdown 的 #overlay 不被改写',
  unrelated.includes('#overlay') && textOnly.includes('#overlay'),
)
check(
  '其他模块的 ItemType 不受影响',
  other.includes("from './types'") && other.includes('ItemType'),
)

console.log(`\nF10 验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
fs.removeSync(dir)
