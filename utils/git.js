/**
 * @file Git 仓库初始化工具
 * @description
 * 为新建项目初始化本地 Git 仓库并配置 husky hooks 路径。
 * 初始提交交给用户执行：创建阶段尚未安装依赖，husky 的 lint-staged 无法运行。
 */

import { execFileSync } from 'node:child_process'
import fs from 'fs-extra'
import path from 'node:path'

/**
 * 初始化本地 Git 仓库
 * @description 仅执行 git init 与 husky 路径配置，不创建初始提交
 * @param {string} rootDir - 项目根目录
 * @returns {boolean} 是否初始化成功
 */
export function initGitRepository(rootDir) {
  try {
    if (!fs.existsSync(path.join(rootDir, '.git'))) {
      execFileSync('git', ['init'], { cwd: rootDir, stdio: 'ignore' })
    }

    if (fs.existsSync(path.join(rootDir, '.husky'))) {
      execFileSync('git', ['config', 'core.hooksPath', '.husky'], {
        cwd: rootDir,
        stdio: 'ignore',
      })
    }

    return true
  } catch {
    return false
  }
}
