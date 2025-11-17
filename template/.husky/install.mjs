#!/usr/bin/env node
/* eslint-disable */

import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '..')

try {
  // 检查是否在Git仓库中
  try {
    execSync('git rev-parse --git-dir', { stdio: 'ignore' })
  } catch (gitError) {
    console.warn('⚠️  未检测到 Git 仓库，跳过 husky 配置。')
    console.log('ℹ️  如需启用 Git hooks，请先执行：git init && npm install')
    process.exit(0)
  }

  // 检查 husky 是否已初始化
  try {
    const currentHooksPath = execSync('git config core.hooksPath', {
      encoding: 'utf-8',
      stdio: 'pipe'
    }).trim()

    if (currentHooksPath === '.husky') {
      process.exit(0)
    }
  } catch (checkError) {
    // 如果未设置 hooks 路径，忽略错误，继续初始化
  }

  // 设置 Git hooks 路径为相对路径（husky标准方式）
  const configCommand = `git config core.hooksPath ".husky"`
  try {
    execSync(configCommand, { stdio: 'ignore' })
    console.log('✅ Git hooks 路径已配置')
  } catch (configError) {
    throw new Error(`配置 Git hooks 路径失败: ${configError.message}`)
  }

  // 设置 hooks 文件权限
  const huskyPath = path.join(projectRoot, '.husky')
  const hooks = ['commit-msg', 'pre-commit']
  hooks.forEach((hook) => {
    const hookPath = path.join(huskyPath, hook)
    if (fs.existsSync(hookPath)) {
      try {
        fs.chmodSync(hookPath, 0o755)
        console.log(`✅ 已设置 ${hook} 的文件权限`)
      } catch (chmodError) {
        console.warn(`⚠️  设置 ${hook} 文件权限失败: ${chmodError.message}`)
      }
    } else {
      console.warn(`⚠️  未找到 hook 文件: ${hookPath}`)
    }
  })

  // 验证配置
  try {
    const configResult = execSync('git config core.hooksPath', {
      encoding: 'utf-8',
      stdio: 'pipe'
    }).trim()

    if (!configResult.includes('.husky')) {
      throw new Error(`无效的 hooks 路径: ${configResult}`)
    }

    console.log('✅ Husky 配置成功完成')
  } catch (verifyError) {
    throw new Error(`验证 husky 配置失败: ${verifyError.message}`)
  }

} catch (error) {
  console.error(`❌ Husky 配置错误: ${error.message}`)
  console.log('ℹ️  您可以手动运行以下命令配置 husky：npx husky install')
  process.exit(1) // 退出时返回错误码，让调用方知道配置失败
}
