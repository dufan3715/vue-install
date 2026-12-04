/**
 * 首次安装后一次性格式化生成项目。
 * 直接复用项目已有的 lint-staged 配置，完成后移除自身与 format:install 命令。
 */
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const marker = path.join(process.cwd(), '.vue-install', 'format-pending')
if (!fs.existsSync(marker)) process.exit(0)

const run = (command) => {
  execSync(command, { cwd: process.cwd(), stdio: 'inherit' })
}

/**
 * 删除一次性 format:install 命令和脚本，恢复 prepare 为 husky。
 */
function removeOneTimeCommand() {
  const packageJsonPath = path.join(process.cwd(), 'package.json')
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
  const scripts = packageJson.scripts || {}

  delete scripts['format:install']
  if (scripts.prepare) {
    const prepareParts = scripts.prepare
      .split('&&')
      .map((part) => part.trim())
      .filter((part) => part !== 'pnpm format:install' && part !== 'pnpm run format:install')
    if (prepareParts.length > 0) {
      scripts.prepare = prepareParts.join(' && ')
    } else {
      delete scripts.prepare
    }
  }
  packageJson.scripts = scripts
  fs.writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`)
  fs.rmSync(path.join(process.cwd(), 'scripts/format-on-install.mjs'), { force: true })
}

try {
  run('git add .')
  try {
    run('pnpm exec lint-staged')
  } finally {
    // lint-staged 会修改并重新暂存文件；执行后恢复未暂存状态
    try {
      execSync('git reset', { cwd: process.cwd(), stdio: 'ignore' })
    } catch {
      // 没有 HEAD 的仓库在部分 Git 版本上也可能失败，忽略即可
    }
  }

  removeOneTimeCommand()
  fs.rmSync(marker, { force: true })
  fs.rmSync(path.dirname(marker), { recursive: true, force: true })
} catch {
  process.stderr.write('✖ 生成项目首次格式化失败，请手动执行 pnpm lint:fix && pnpm format:fix\n')
  process.exit(1)
}
