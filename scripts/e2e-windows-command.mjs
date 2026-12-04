/**
 * F14：Windows 下 npm.cmd 与 cmd.exe 参数兼容
 * 用法：node scripts/e2e-windows-command.mjs
 */
import { getNpmCommand, getNpmInvocation } from '../utils/packageHelpers.js'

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

const originalPlatform = process.platform
try {
  Object.defineProperty(process, 'platform', { value: 'win32', configurable: true })

  check('Windows 使用 npm.cmd', getNpmCommand() === 'npm.cmd')
  const invocation = getNpmInvocation(['view', 'vue@^3.5.46', 'version'])
  check('Windows npm 经 shell 启动', invocation.options.shell === true)
  check('Windows 范围参数整体加引号', invocation.args[1] === '"vue@^3.5.46"')
} finally {
  Object.defineProperty(process, 'platform', {
    value: originalPlatform,
    configurable: true,
  })
}

check('非 Windows 使用 npm', getNpmCommand() === 'npm')
const unixInvocation = getNpmInvocation(['view', 'vue@^3.5.46', 'version'])
check('非 Windows 不启用 shell', unixInvocation.options.shell === false)
check('非 Windows 参数不额外加引号', unixInvocation.args[1] === 'vue@^3.5.46')

console.log(`\nF14 验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
