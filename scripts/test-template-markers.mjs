import fs from 'fs-extra'
import os from 'os'
import path from 'path'

import { assertNoFeatureMarkers, renderFeatureMarkers } from '../utils/templateMarkers.js'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vue-install-markers-'))
let passed = 0
let failed = 0

function check(name, condition) {
  if (condition) {
    console.log(`✔ ${name}`)
    passed += 1
  } else {
    console.error(`✘ ${name}`)
    failed += 1
  }
}

function file(name, content) {
  const filePath = path.join(root, name)
  fs.ensureDirSync(path.dirname(filePath))
  fs.writeFileSync(filePath, content)
  return filePath
}

function render(name, content, context) {
  const filePath = file(name, content)
  renderFeatureMarkers(filePath, context)
  return fs.readFileSync(filePath, 'utf-8')
}

function throws(name, fn) {
  try {
    fn()
    check(name, false)
  } catch {
    check(name, true)
  }
}

const jsIf = render(
  'js-if.ts',
  `const value = 1
// #feature:if pinia
import { useUserStore } from '@/stores/useUserStore'
// #feature:else
import { useRouter } from 'vue-router'
// #feature:endif
`,
  { pinia: true },
)
check('JS if 保留启用分支', jsIf.includes("from '@/stores/useUserStore'"))
check('JS if 删除未启用分支', !jsIf.includes('vue-router'))
check('JS if 删除标记', !jsIf.includes('#feature:'))

const jsElse = render(
  'js-else.ts',
  `// #feature:if pinia
import { useUserStore } from '@/stores/useUserStore'
// #feature:else
import { useRouter } from 'vue-router'
// #feature:endif
`,
  { pinia: false },
)
check('JS else 保留兜底分支', jsElse.includes("from 'vue-router'"))
check('JS else 删除启用分支', !jsElse.includes('useUserStore'))

const html = render(
  'html.vue',
  `<template>
  <div>
    <!-- #feature:if pinia -->
    <span>pinia</span>
    <!-- #feature:else -->
    <span>router</span>
    <!-- #feature:endif -->
  </div>
</template>
`,
  { pinia: false },
)
check('HTML 注释标记生效', html.includes('<span>router</span>'))
check('HTML 注释标记清理', !html.includes('#feature:'))

const css = render(
  'style.css',
  `/* #feature:if tailwindcss */
.a { color: red; }
/* #feature:else */
.b { color: blue; }
/* #feature:endif */
`,
  { tailwindcss: true },
)
check('CSS 块注释标记生效', css.includes('.a'))
check('CSS 块注释标记清理', !css.includes('#feature:'))

const yaml = render(
  'config.yaml',
  `# #feature:if tailwindcss
allowBuilds:
  esbuild: true
# #feature:endif
`,
  { tailwindcss: true },
)
check('YAML 标记生效', yaml.includes('allowBuilds'))
check('YAML 标记清理', !yaml.includes('#feature:'))

const nested = render(
  'nested.html',
  `<!-- #feature:if pinia -->
A
<!-- #feature:if not:pinia -->
X
<!-- #feature:else -->
Y
<!-- #feature:endif -->
<!-- #feature:else -->
B
<!-- #feature:endif -->
`,
  { pinia: true },
)
check('嵌套 if/else 正确求值', nested.includes('A') && nested.includes('Y'))
check('嵌套 if 删除错误分支', !nested.includes('X') && !nested.includes('B'))
check('嵌套标记清理', !nested.includes('#feature:'))

const elseif = render(
  'elseif.ts',
  `// #feature:if ui=antdv-next
A
// #feature:elseif ui=vant
B
// #feature:else
C
// #feature:endif
`,
  { ui: 'vant' },
)
check('elseif 命中第二分支', elseif.includes('B') && !elseif.includes('A') && !elseif.includes('C'))

const labeled = render(
  'labeled.ts',
  `// #feature:if pinia
A
// #feature:else pinia
B
// #feature:end pinia
`,
  { pinia: false },
)
check('带标签的 else/end 生效', labeled.includes('B') && !labeled.includes('A'))
check('带标签的结束标记被清理', !labeled.includes('#feature:'))

throws('结束标签不匹配报错', () =>
  render('mismatch-end.ts', '// #feature:if pinia\nA\n// #feature:end theme\n', { pinia: true }),
)
throws('else 标签不匹配报错', () =>
  render(
    'mismatch-else.ts',
    '// #feature:if pinia\nA\n// #feature:else theme\n// #feature:end pinia\n',
    { pinia: true },
  ),
)

const namespaced = render(
  'namespaced.ts',
  `// #pinia:if
A
// #pinia:else
B
// #pinia:end
`,
  { pinia: false },
)
check('功能命名空间 if/else/end 生效', namespaced.includes('B') && !namespaced.includes('A'))
check('功能命名空间标记被清理', !namespaced.includes('#pinia:'))

const uiNamespaced = render(
  'ui-namespaced.ts',
  `// #ui:if antdv-next
A
// #ui:elseif vant
B
// #ui:else
C
// #ui:end
`,
  { ui: 'vant' },
)
check('UI 命名空间 elseif 求值', uiNamespaced.includes('B') && !uiNamespaced.includes('A'))

const unless = render(
  'unless.ts',
  `// #theme:unless
A
// #theme:else
B
// #theme:end
`,
  { theme: false },
)
check('unless 反向条件生效', unless.includes('A') && !unless.includes('B'))

const styleNamespaced = render(
  'style-namespaced.ts',
  `// #style:if tailwindcss
A
// #style:else
B
// #style:end
`,
  { tailwindcss: false },
)
check('style 命名空间条件生效', styleNamespaced.includes('B') && !styleNamespaced.includes('A'))

throws('命名空间结束标签不匹配报错', () =>
  render('ns-mismatch.ts', '// #pinia:if\nA\n// #theme:end\n', { pinia: true }),
)

const andCondition = render(
  'and.ts',
  `// #feature:if antd and i18n
A
// #feature:else antd and i18n
B
// #feature:end antd and i18n
`,
  { antd: true, i18n: false },
)
check('and 条件全部成立才命中', andCondition.includes('B') && !andCondition.includes('A'))

const andNot = render(
  'and-not.ts',
  `// #feature:if antd and not:theme
A
// #feature:end antd and not:theme
`,
  { antd: true, theme: false },
)
check('and 支持 not: 条件', andNot.includes('A'))

const andNamespaced = render(
  'and-namespaced.ts',
  `// #ui:if antdv-next and theme
A
// #ui:else
B
// #ui:end
`,
  { ui: 'antdv-next', theme: true },
)
check('UI 命名空间支持 and', andNamespaced.includes('A') && !andNamespaced.includes('B'))

throws('and 空条件报错', () =>
  render('and-empty.ts', '// #feature:if antd and \nA\n// #feature:end\n', { antd: true }),
)

throws('未闭合标记报错', () => render('unclosed.ts', '// #feature:if pinia\nA\n', { pinia: true }))
throws('未知条件报错', () =>
  render('unknown.ts', '// #feature:if unknown\nA\n// #feature:endif\n', { pinia: true }),
)
throws('裸标记报错', () => render('raw.ts', '#feature:if pinia\nA\n', { pinia: true }))
throws('非法标记报错', () => render('invalid.ts', '// #feature:foo\nA\n', { pinia: true }))

const plain = render('plain.ts', 'const value = 1\n', { pinia: true })
check('无标记文件保持不变', plain === 'const value = 1\n')

const auditPath = file('audit.ts', '// #feature:if pinia\n')
throws('残留标记断言失败', () => assertNoFeatureMarkers(auditPath))

fs.removeSync(root)
console.log(`\n标记验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
