import fs from 'fs-extra'
import path from 'path'
import { execSync } from 'child_process'
import ora from 'ora'
import chalk from 'chalk'

export default async () => {
  console.clear()
  console.log(chalk.green('┌ ') + chalk.blue('🪝 创建Vue Hook'))
  console.log(chalk.green('│'))
  console.log(chalk.green('◇') + ' 在当前Vue项目中创建Vue Hook')
  console.log(chalk.green('│'))
  console.log(chalk.yellow('⚠️ 此功能正在开发中...'))
  console.log(`${chalk.green('└')} ${chalk.red('暂时不可用')}`)
}
