#!/usr/bin/env node

import { Command } from 'commander'
import { select } from '@inquirer/prompts'
import chalk from 'chalk'
import { pastel } from 'gradient-string'

const program = new Command()

program
  .name('@qin-ui/vue-install')
  .description('多功能Vue开发工具集')
  .version('1.0.0')
  .action(async () => {
    try {
      // 显示主菜单
      console.clear()
      console.log(chalk.green('┌ ') + pastel('@qin-ui/vue-install - 多功能Vue开发工具集'))
      console.log(chalk.green('│'))

      const choice = await select({
        message: chalk.green('请选择要使用的功能：'),
        choices: [
          {
            name: '🐉 创建Vue应用',
            value: 'create-app',
            description: '创建功能完整的Vue 3项目',
          },
          {
            name: '🏗️  创建Monorepo项目',
            value: 'create-monorepo',
            description: '基于pnpm workspace的monorepo项目',
          },
          {
            name: '🔌 添加Vue功能模块',
            value: 'create-vue-features',
            description: '为现有Vue项目添加功能模块（i18n等）',
          },
          {
            name: '🧱 创建组件',
            value: 'create-component',
            description: '在当前项目中创建Vue组件',
          },
          {
            name: '🛠️  创建工具函数',
            value: 'create-utils',
            description: '在当前项目中创建工具函数',
          },
          {
            name: '🪝  创建Vue Hook',
            value: 'create-hook',
            description: '在当前项目中创建Vue Hook',
          },
          {
            name: '📄 创建示例页面',
            value: 'create-example',
            description: '在当前项目中创建示例页面',
          },
        ],
        theme: {
          prefix: chalk.green('◆'),
        },
      })

      console.log(chalk.green('│'))
      console.log(`${chalk.green('└')} ${chalk.blue('正在加载模块...')}`)

      const module = await import(`../modules/${choice}/index.js`)
      await module.default()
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
