#!/usr/bin/env node
try {
  const { execSync } = require('child_process')
  const fsSync = require('fs')
  const path = require('path')

  // 设置 Git hooks 路径
  execSync('git config core.hooksPath .husky', { stdio: 'ignore' })

  // 设置 hooks 文件权限
  const hooks = ['commit-msg', 'pre-commit']
  hooks.forEach((hook) => {
    const hookPath = path.join('.husky', hook)
    if (fsSync.existsSync(hookPath)) {
      fsSync.chmodSync(hookPath, 0o755)
    }
  })

  console.log('✅ Husky configured successfully')
} catch (error) {
  // 静默失败，不影响主流程
}
