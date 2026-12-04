/**
 * P0-2：独立补装 theme / vue-i18n 时必须复制 Header 引用的切换器组件
 * 用法：node scripts/e2e-standalone-switchers.mjs
 */
import fs from 'fs-extra'
import os from 'os'
import path from 'path'

const { featureHandler: themeHandler } = await import('../modules/create-features/theme/index.js')
const { featureHandler: i18nHandler } = await import('../modules/create-features/vue-i18n/index.js')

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

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p0-2-'))
fs.outputFileSync(
  path.join(dir, 'package.json'),
  JSON.stringify(
    {
      name: 'p0-2',
      dependencies: { 'ant-design-vue': '^4.2.6', vue: '^3.5.46' },
      devDependencies: {},
    },
    null,
    2,
  ),
)
fs.outputFileSync(
  path.join(dir, 'src/App.vue'),
  `<script setup lang="ts">\nconst currentTheme = ref<'light' | 'dark'>('light')\n</script>\n<template><router-view /></template>\n`,
)
fs.outputFileSync(
  path.join(dir, 'src/components/Layout/index.vue'),
  `<script setup lang="ts">\nconst currentTheme = ref<'light' | 'dark'>('light')\n</script>\n<template><div /></template>\n`,
)
fs.outputFileSync(
  path.join(dir, 'src/components/Layout/Header.vue'),
  `<template>
  <div>
    <slot name="theme-switcher" />
    <slot name="locale-switcher" />
  </div>
</template>
`,
)

await themeHandler(true, dir)
await i18nHandler(true, dir)

check(
  '独立补装 theme 后复制 ThemeSwitcher',
  fs.existsSync(path.join(dir, 'src/components/ThemeSwitcher/index.vue')),
)
check(
  '独立补装 i18n 后复制 LocaleSwitcher',
  fs.existsSync(path.join(dir, 'src/components/LocaleSwitcher/index.vue')),
)
const header = fs.readFileSync(path.join(dir, 'src/components/Layout/Header.vue'), 'utf8')
check('Header 不再保留 theme 占位 slot', !header.includes('theme-switcher'))
check('Header 不再保留 i18n 占位 slot', !header.includes('locale-switcher'))
check(
  'Header 引用 ThemeSwitcher 与 LocaleSwitcher',
  header.includes('<ThemeSwitcher />') && header.includes('<LocaleSwitcher />'),
)

console.log(`\nP0-2 验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
fs.removeSync(dir)
