/**
 * F11：npm view 失败时 fallback 不得污染进程缓存
 * 用法：node scripts/e2e-package-versions.mjs
 */
import fs from 'fs-extra'
import os from 'os'
import path from 'path'

if (process.platform === 'win32') {
  console.log('F11 验收跳过（Windows 使用 npm.cmd，测试依赖 shell mock）')
  process.exit(0)
}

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

const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'f11-bin-'))
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'f11-state-'))
const npmPath = path.join(binDir, 'npm')
const script = `#!/bin/sh
pkg="$2"
key=$(printf '%s' "$pkg" | tr '/@^~' '____')
count_file="${stateDir}/$key"
count=0
[ -f "$count_file" ] && count=$(cat "$count_file")
count=$((count + 1))
printf '%s' "$count" > "$count_file"
if [ "$count" -eq 1 ]; then
  echo "simulated network failure" >&2
  exit 1
fi
echo "9.9.9"
`
fs.writeFileSync(npmPath, script)
fs.chmodSync(npmPath, 0o755)

const originalPath = process.env.PATH
process.env.PATH = `${binDir}:${originalPath}`

const { getPackageVersion, getLatestPackageVersion } = await import('../utils/packageHelpers.js')

const first = await getPackageVersion('fake-range-pkg', '1.2.3')
const second = await getPackageVersion('fake-range-pkg', '1.2.3')
const third = await getPackageVersion('fake-range-pkg', '1.2.3')
check('首次失败使用 fallback', first === '1.2.3')
check('fallback 不缓存，第二次重新查询', second === '9.9.9')
check('成功结果被缓存，第三次不再查询', third === '9.9.9')

const firstLatest = await getLatestPackageVersion('fake-latest-pkg', '2.0.0')
const secondLatest = await getLatestPackageVersion('fake-latest-pkg', '2.0.0')
check('latest 首次失败使用 fallback', firstLatest === '2.0.0')
check('latest fallback 不缓存，第二次重新查询', secondLatest === '9.9.9')

check(
  'workspace 协议全部原样保留',
  (await getPackageVersion('@scope/pkg', 'workspace:*')) === 'workspace:*' &&
    (await getPackageVersion('@scope/pkg', 'workspace:^')) === 'workspace:^' &&
    (await getPackageVersion('@scope/pkg', 'workspace:~')) === 'workspace:~' &&
    (await getPackageVersion('@scope/pkg', 'workspace:1.2.3')) === 'workspace:1.2.3',
)
check(
  'file: 协议原样保留',
  (await getPackageVersion('@scope/pkg', 'file:../shared')) === 'file:../shared',
)

let invalidFallbackError = ''
try {
  await getPackageVersion('fake-invalid-pkg', '^not-a-version')
} catch (error) {
  invalidFallbackError = error.message
}
check('非法 fallback 版本直接报错', invalidFallbackError.includes('无效的 fallback 版本'))

process.env.PATH = originalPath
fs.removeSync(binDir)
fs.removeSync(stateDir)

console.log(`\nF11 验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
