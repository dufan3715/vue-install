/**
 * F9：theme 集成不得留下未使用的 useTheme import
 * 用法：node scripts/e2e-theme-import.mjs
 */
import fs from 'fs-extra'
import os from 'os'
import path from 'path'

const { featureHandler: themeHandler } = await import('../modules/create-features/theme/index.js')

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

function createProject(appScript, layoutScript) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'f9-theme-'))
  fs.outputFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ name: 'f9', dependencies: {}, devDependencies: {} }, null, 2),
  )
  fs.outputFileSync(
    path.join(dir, 'src/App.vue'),
    `<script setup lang="ts">\n${appScript}\n</script>\n<template><div /></template>\n`,
  )
  fs.outputFileSync(
    path.join(dir, 'src/components/Layout/index.vue'),
    `<script setup lang="ts">\n${layoutScript}\n</script>\n<template><div /></template>\n`,
  )
  return dir
}

const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf-8')

// 1. 没有 currentTheme：不注入 useTheme
const noThemeDir = createProject(`const foo = ref('x')`, `const foo = ref('x')`)
await themeHandler(true, noThemeDir)
const noThemeApp = read(noThemeDir, 'src/App.vue')
const noThemeLayout = read(noThemeDir, 'src/components/Layout/index.vue')
check('没有 currentTheme 时 App 不注入 useTheme', !noThemeApp.includes("from '@/theme'"))
check('没有 currentTheme 时 Layout 不注入 useTheme', !noThemeLayout.includes("from '@/theme'"))

// 2. 存在 currentTheme：注入并替换为 useTheme().theme
const withThemeDir = createProject(
  `const currentTheme = ref<'light' | 'dark'>('light')`,
  `const currentTheme = ref<'light' | 'dark'>('light')`,
)
await themeHandler(true, withThemeDir)
const withThemeApp = read(withThemeDir, 'src/App.vue')
const withThemeLayout = read(withThemeDir, 'src/components/Layout/index.vue')
check('有 currentTheme 时 App 注入 useTheme', withThemeApp.includes("from '@/theme'"))
check('有 currentTheme 时 App 使用 useTheme().theme', withThemeApp.includes('useTheme().theme'))
check('有 currentTheme 时 Layout 注入 useTheme', withThemeLayout.includes("from '@/theme'"))
check(
  '有 currentTheme 时 Layout 使用 useTheme().theme',
  withThemeLayout.includes('useTheme().theme'),
)

// 3. 历史误加 import：无 currentTheme 时清理
const staleDir = createProject(
  `import { useTheme } from '@/theme'\nconst foo = ref('x')`,
  `import { useTheme } from '@/theme'\nconst foo = ref('x')`,
)
await themeHandler(true, staleDir)
check(
  '无 currentTheme 时清理历史 useTheme import',
  !read(staleDir, 'src/App.vue').includes("from '@/theme'") &&
    !read(staleDir, 'src/components/Layout/index.vue').includes("from '@/theme'"),
)

console.log(`\nF9 验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
