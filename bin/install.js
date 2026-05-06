#!/usr/bin/env node

import chalk from 'chalk'
import { Command } from 'commander'
import fs from 'fs-extra'
import gradient from 'gradient-string'
import path from 'path'
import { fileURLToPath } from 'url'

import * as componentsModule from '../modules/create-components/index.js'
import * as examplesModule from '../modules/create-examples/index.js'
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
import * as utilsModule from '../modules/create-utils/index.js'
import { gridSelect } from '../utils/gridSelect.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkg = fs.readJsonSync(path.join(__dirname, '../package.json'))

const program = new Command()

const titleGradient = gradient(['#42d392', '#647eff'])

const codeGenModules = [hooksModule, utilsModule, examplesModule, componentsModule]

program
  .name('@qin-ui/vue-install')
  .description('多功能Vue开发工具集')
  .version(pkg.version)
  .action(async () => {
    try {
      console.clear()
      console.log()
      console.log(
        chalk.green('  ┌───────') +
          titleGradient('   @qin-ui/vue-install   ') +
          chalk.green('───────┐'),
      )
      console.log(
        chalk.green('  │') +
          chalk.dim('多功能Vue开发工具集'.padStart(21)).padEnd(40) +
          chalk.green('│'),
      )
      const versionStr = `v${pkg.version}`
      const paddingLeftStr = ' '.repeat((39 - versionStr.length) / 2)
      const paddingRightStr = ' '.repeat(39 - versionStr.length - paddingLeftStr.length)
      console.log(
        chalk.green('  │') +
          chalk.dim(paddingLeftStr + versionStr + paddingRightStr) +
          chalk.green('│'),
      )
      console.log(chalk.green('  └───────────────────────────────────────┘'))
      console.log()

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

      if (choice.startsWith('feature:')) {
        const featureValue = choice.replace('feature:', '')
        console.log(`${chalk.green('└')} ${chalk.blue('正在添加功能模块...')}`)
        console.log()
        await executeFeature(featureValue)
      } else if (choice.startsWith('ui-lib:')) {
        const libraryName = choice.replace('ui-lib:', '')
        console.log(`${chalk.green('└')} ${chalk.blue('正在安装 UI 库...')}`)
        console.log()
        await executeUILibrary(libraryName)
      } else if (choice.startsWith('ui-comp:')) {
        const [, libraryName, componentName] = choice.split(':')
        console.log(`${chalk.green('└')} ${chalk.blue('正在安装组件...')}`)
        console.log()
        await executeComponent(libraryName, componentName)
      } else if (choice.includes(':')) {
        const [modulePath, featureValue] = choice.split(':')
        console.log(`${chalk.green('└')} ${chalk.blue('正在执行...')}`)
        console.log()
        const mod = codeGenModules.find((m) => m.moduleInfo.value === modulePath)
        if (mod) {
          await mod.executeFeature(featureValue)
        }
      } else {
        console.log(`${chalk.green('└')} ${chalk.blue('正在加载模块...')}`)
        const module = await import(`../modules/${choice}/index.js`)
        await module.default()
      }
    } catch (error) {
      console.log(chalk.green('│'))
      if (error.message?.includes('User force closed')) {
        console.log(`${chalk.green('└')} ${chalk.red('✖ 操作取消')}`)
      } else {
        console.log(`${chalk.green('└')} ${chalk.red(error.message)}`)
      }
      process.exit(1)
    }
  })

program.parse()
