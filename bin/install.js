#!/usr/bin/env node

import chalk from 'chalk'
import { Command } from 'commander'
import fs from 'fs-extra'
import gradient from 'gradient-string'
import path from 'path'
import { fileURLToPath } from 'url'

import * as componentsModule from '../modules/create-components/index.js'
import {
  executeFeature,
  features as featuresModuleFeatures,
} from '../modules/create-features/index.js'
import * as hooksModule from '../modules/create-hooks/index.js'
import {
  executeComponent,
  executeUILibrary,
  loadUIComponents,
  loadUILibraries,
} from '../modules/create-ui/index.js'
import { displayWidth, gridSelect } from '../utils/gridSelect.js'
import { runPreflightAndConfirm } from '../utils/preflightConfirm.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkg = fs.readJsonSync(path.join(__dirname, '../package.json'))

const program = new Command()

const titleGradient = gradient(['#42d392', '#647eff'])

/**
 * 按真实终端显示宽度（等宽汉字占 2 格）居中填充文本
 * @param {string} text - 内容文本
 * @param {number} innerWidth - 边框净宽
 * @returns {string} 居中后的字符串
 */
function centerText(text, innerWidth = 39) {
  const width = displayWidth(text)
  const padding = Math.max(0, innerWidth - width)
  const left = ' '.repeat(Math.floor(padding / 2))
  const right = ' '.repeat(padding - left.length)
  return left + text + right
}

// 注：create-utils / create-examples 为空壳模块（templates 目录为空），已移除注册；
// 恢复时在 git 历史中可找到原实现
const codeGenModules = [hooksModule, componentsModule]

program
  .name('@qin-ui/vue-install')
  .description('多功能Vue开发工具集')
  .version(pkg.version)
  .action(async () => {
    try {
      console.clear()

      const versionStr = `v${pkg.version}`
      // 统一构建精准对齐的横幅边框（内宽 39，总宽 43）
      const banner = [
        chalk.green('  ┌───────') +
          titleGradient('   @qin-ui/vue-install   ') +
          chalk.green('───────┐'),
        chalk.green('  │') + chalk.dim(centerText('多功能Vue开发工具集', 39)) + chalk.green('│'),
        chalk.green('  │') + chalk.dim(centerText(versionStr, 39)) + chalk.green('│'),
        chalk.green('  └───────────────────────────────────────┘'),
        '',
      ].join('\n')

      // ═══════════════════════════════════════════
      // 构建分组数据
      // ═══════════════════════════════════════════
      const groups = []

      // 一级：项目创建
      groups.push({
        title: '📦 项目创建',
        items: [
          {
            name: '🐉 创建Vue应用',
            value: 'create-app',
            description: '创建功能完整的Vue 3项目',
          },
          {
            name: '🏗️  创建Monorepo',
            value: 'create-monorepo',
            description: '基于pnpm workspace的monorepo项目',
          },
        ],
      })

      // 一级：功能模块
      groups.push({
        title: '⚙️  功能模块',
        items: featuresModuleFeatures.map((f) => ({
          name: f.name.replace(/^\s*/, ''),
          value: `feature:${f.value}`,
          description: f.description,
        })),
      })

      // 一级：代码生成（含子模块）
      for (const mod of codeGenModules) {
        const features = await mod.loadFeatures()
        if (features.length > 0) {
          groups.push({
            title: `${mod.moduleInfo.name}`,
            items: features.map((f) => ({
              name: f.name,
              value: `${mod.moduleInfo.value}:${f.value}`,
              description: f.description,
            })),
          })
        }
      }

      // 一级：UI 组件库 - UI Libraries
      const uiLibraries = await loadUILibraries()
      if (uiLibraries.length > 0) {
        groups.push({
          title: '🎨 UI 组件库',
          items: uiLibraries.map((lib) => ({
            name: lib.name,
            value: `ui-lib:${lib.value}`,
            description: lib.description,
          })),
        })

        // UI Components（按 UI 库分组）
        for (const lib of uiLibraries) {
          const components = await loadUIComponents(lib.value)
          if (components.length > 0) {
            groups.push({
              subtitle: `${lib.name} 组件`,
              items: components.map((comp) => ({
                name: comp.name,
                value: `ui-comp:${lib.value}:${comp.value}`,
                description: comp.description,
              })),
            })
          }
        }
      } else {
        groups.push({
          title: '🎨 UI 组件库',
          items: [
            {
              name: chalk.dim('暂无可用 UI 库'),
              value: 'ui-lib:disabled',
              disabled: true,
            },
          ],
        })
      }

      // 使用网格选择器
      const choice = await gridSelect({
        header: banner,
        message: chalk.green('请选择要使用的功能'),
        groups,
        columns: 3,
        theme: {
          prefix: chalk.green('◆'),
          highlight: (text) => chalk.greenBright.bold(text),
          description: (text) => chalk.greenBright.italic(text),
        },
      })

      console.log(chalk.green('│'))

      // 单独功能选择前置校验与确认（非项目创建模块）
      const isStandaloneFeature =
        choice.startsWith('feature:') ||
        choice.startsWith('ui-lib:') ||
        choice.startsWith('ui-comp:') ||
        choice.includes(':')

      if (isStandaloneFeature) {
        const preflight = await runPreflightAndConfirm(choice)
        if (!preflight.ok) {
          process.exit(preflight.reason === 'user_cancelled' ? 0 : 1)
        }

        const targetDir = preflight.targetDir

        if (choice.startsWith('feature:')) {
          const featureValue = choice.replace('feature:', '')
          console.log(`${chalk.green('└')} ${chalk.blue('正在添加功能模块...')}`)
          console.log()
          await executeFeature(featureValue, targetDir)
        } else if (choice.startsWith('ui-lib:')) {
          const libraryName = choice.replace('ui-lib:', '')
          console.log(`${chalk.green('└')} ${chalk.blue('正在安装 UI 库...')}`)
          console.log()
          await executeUILibrary(libraryName, targetDir)
        } else if (choice.startsWith('ui-comp:')) {
          const [, libraryName, componentName] = choice.split(':')
          console.log(`${chalk.green('└')} ${chalk.blue('正在安装组件...')}`)
          console.log()
          await executeComponent(libraryName, componentName, targetDir)
        } else if (choice.includes(':')) {
          const [modulePath, featureValue] = choice.split(':')
          console.log(`${chalk.green('└')} ${chalk.blue('正在执行...')}`)
          console.log()
          const mod = codeGenModules.find((m) => m.moduleInfo.value === modulePath)
          if (mod) {
            await mod.executeFeature(featureValue, targetDir)
          }
        }
      } else {
        console.log(`${chalk.green('└')} ${chalk.blue('正在加载模块...')}`)
        const module = await import(`../modules/${choice}/index.js`)
        await module.default()
      }
    } catch (error) {
      console.log(chalk.green('│'))
      if (error?.message?.includes('User force closed')) {
        console.log(`${chalk.green('└')} ${chalk.red('✖ 操作取消')}`)
      } else {
        // 非 Error 抛出物（字符串等）与空 message 兜底，保留堆栈便于排查
        const detail = error?.stack || error?.message || String(error)
        console.log(`${chalk.green('└')} ${chalk.red(detail)}`)
      }
      process.exit(1)
    }
  })

program.parse()
