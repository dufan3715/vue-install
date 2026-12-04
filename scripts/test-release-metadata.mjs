/**
 * 发布元数据验收：版本、publishConfig、许可证、CHANGELOG 与工作流齐备
 * 用法：node scripts/test-release-metadata.mjs
 */
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = fs.readJsonSync(path.join(root, 'package.json'))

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

check('版本号有效', /^\d+\.\d+\.\d+/.test(pkg.version))
check('包名为 @qin-ui/vue-install', pkg.name === '@qin-ui/vue-install')
check('publishConfig 为 public', pkg.publishConfig?.access === 'public')
check(
  '仓库地址为 dufan3715/vue-install',
  pkg.repository?.url === 'https://github.com/dufan3715/vue-install.git',
)
check(
  'files 包含 CLI 与模板',
  ['bin', 'modules', 'utils', 'LICENSE', 'README.md', 'CHANGELOG.md'].every((item) =>
    pkg.files.includes(item),
  ),
)
check('Node engines 与 Stylelint 18 一致', pkg.engines?.node === '^22.22.2 || ^24.15.0 || >=26.0.0')
check('存在 LICENSE', fs.existsSync(path.join(root, 'LICENSE')))
check('存在 CHANGELOG', fs.existsSync(path.join(root, 'CHANGELOG.md')))
check('存在 RELEASE', fs.existsSync(path.join(root, 'RELEASE.md')))
check(
  'CHANGELOG 包含当前版本',
  fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf-8').includes(`## [${pkg.version}]`),
)
check('存在 CI 工作流', fs.existsSync(path.join(root, '.github/workflows/ci.yml')))
check('不提供自动 Release 工作流', !fs.existsSync(path.join(root, '.github/workflows/release.yml')))
check(
  '发布门禁包含单应用与 Monorepo 构建',
  pkg.scripts.prepublishOnly.includes('test:e2e') &&
    pkg.scripts.prepublishOnly.includes('test:e2e:monorepo'),
)
check('存在 Docs 工作流', fs.existsSync(path.join(root, '.github/workflows/deploy-docs.yml')))
const releaseDoc = fs.readFileSync(path.join(root, 'RELEASE.md'), 'utf-8')
check(
  '发布文档为手动 npm 登录流程',
  releaseDoc.includes('npm login') && !releaseDoc.includes('secrets.NPM_TOKEN'),
)
check(
  '模板保留 format-pending 标记',
  fs.existsSync(path.join(root, 'modules/create-app/template/.vue-install/format-pending')),
)

console.log(`\n发布元数据验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
