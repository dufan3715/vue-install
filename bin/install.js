#!/usr/bin/env node

import { select, Separator } from '@inquirer/prompts'
import chalk from 'chalk'
import { Command } from 'commander'
import fs from 'fs-extra'
import gradient from 'gradient-string'
import path from 'path'
import { fileURLToPath } from 'url'

// 导入功能模块
import * as componentsModule from '../modules/create-components/index.js'
import * as examplesModule from '../modules/create-examples/index.js'
import {
  executeFeature,
  features as featuresModuleFeatures,
} from '../modules/create-features/index.js'
import * as hooksModule from '../modules/create-hooks/index.js'
import * as utilsModule from '../modules/create-utils/index.js'

// 读取 package.json 获取版本号
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkg = fs.readJsonSync(path.join(__dirname, '../package.json'))

const program = new Command()

// 自定义渐变色 (Vue 绿 -> 蓝紫)
const titleGradient = gradient(['#42d392', '#647eff'])

// 代码生成模块配置
const codeGenModules = [hooksModule, utilsModule, examplesModule, componentsModule]

/**
 * 创建一级分类标题
 */
function createCategoryTitle(title) {
  return new Separator(chalk.bold.cyan(`  ${title}`))
}

/**
 * 创建二级模块标题
 */
function createModuleTitle(name) {
  return new Separator(chalk.dim(`    ${name}`))
}

/**
 * 创建空行分隔符
 */
function createSpacer() {
  return new Separator(' ')
}

program
  .name('@qin-ui/vue-install')
  .description('多功能Vue开发工具集')
  .version(pkg.version)
  .action(async () => {
    try {
      // 显示主菜单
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

      // 构建菜单选项
      const choices = []

      // ═══════════════════════════════════════════
      // 一级：项目创建
      // ═══════════════════════════════════════════
      choices.push(createSpacer())
      choices.push(createCategoryTitle('项目创建'))
      choices.push(createSpacer())
      choices.push({
        name: `  🐉 创建Vue应用`,
        value: 'create-app',
        description: '创建功能完整的Vue 3项目',
      })
      choices.push({
        name: `  🏗️  创建Monorepo项目`,
        value: 'create-monorepo',
        description: '基于pnpm workspace的monorepo项目',
      })

      // ═══════════════════════════════════════════
      // 一级：功能模块
      // ═══════════════════════════════════════════
      choices.push(createSpacer())
      choices.push(createSpacer())
      choices.push(createCategoryTitle('功能模块'))
      choices.push(createSpacer())
      for (const f of featuresModuleFeatures) {
        choices.push({
          name: `  ${f.name}`,
          value: `feature:${f.value}`,
          description: f.description,
        })
      }

      // ═══════════════════════════════════════════
      // 一级：代码生成（含二级和三级）
      // ═══════════════════════════════════════════
      choices.push(createSpacer())
      choices.push(createSpacer())
      choices.push(createCategoryTitle('代码生成'))

      for (const mod of codeGenModules) {
        // 二级：模块标题
        choices.push(createSpacer())
        choices.push(createModuleTitle(mod.moduleInfo.name))
        // 三级：具体功能（动态加载）
        const features = await mod.loadFeatures()
        if (features.length === 0) {
          choices.push({
            name: `      ${chalk.dim('暂无可用功能')}`,
            value: `${mod.moduleInfo.value}:disabled`,
            disabled: true,
          })
        } else {
          for (const f of features) {
            choices.push({
              name: `      ${f.name}`,
              value: `${mod.moduleInfo.value}:${f.value}`,
              description: f.description,
            })
          }
        }
      }

      choices.push(createSpacer())

      const choice = await select({
        message: chalk.green('请选择要使用的功能'),
        choices,
        theme: {
          prefix: chalk.green('◆'),
          style: {
            highlight: (text) => chalk.greenBright.bold(text),
            description: (text) => chalk.dim.italic(text),
          },
        },
        loop: false,
        pageSize: 10,
      })

      console.log(chalk.green('│'))

      // 解析选择并执行
      if (choice.startsWith('feature:')) {
        // 功能模块（create-features）
        const featureValue = choice.replace('feature:', '')
        console.log(`${chalk.green('└')} ${chalk.blue('正在添加功能模块...')}`)
        console.log()
        await executeFeature(featureValue)
      } else if (choice.includes(':')) {
        // 代码生成模块
        const [modulePath, featureValue] = choice.split(':')
        console.log(`${chalk.green('└')} ${chalk.blue('正在执行...')}`)
        console.log()
        const mod = codeGenModules.find((m) => m.moduleInfo.value === modulePath)
        if (mod) {
          await mod.executeFeature(featureValue)
        }
      } else {
        // 独立模块（create-app, create-monorepo）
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
