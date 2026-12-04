/**
 * F16：featureManifest 依赖版本与文件清单必须与当前 handler 一致
 * 用法：node scripts/e2e-feature-manifest.mjs
 */
import { featureManifests } from '../utils/featureManifest.js'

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

const expectedDeps = {
  'feature:vue-router': 'vue-router (^5.5.1)',
  'feature:pinia': 'pinia (^4.1.0)',
  'feature:vue-i18n': 'vue-i18n (^11.4.23)',
  'feature:tailwindcss': 'tailwindcss (^4.3.5)',
  'feature:less': 'less (^4.9.1)',
  'feature:sass': 'sass (^1.108.2)',
  'feature:axios': 'axios (^1.21.1)',
  'feature:jsx': '@vitejs/plugin-vue-jsx (^5.1.6)',
  'ui-lib:ant-design-vue': 'ant-design-vue (^4.2.6)',
  'ui-lib:antdv-next': 'antdv-next (^1.8.3)',
  'ui-lib:element-plus': 'element-plus (^2.14.8)',
  'ui-lib:vant': 'vant (^4.10.2)',
}

for (const [key, dep] of Object.entries(expectedDeps)) {
  const manifest = featureManifests[key]
  check(
    `${key} 版本与 handler 一致`,
    Boolean(manifest?.effects?.dependencies?.some((item) => item.includes(dep))),
  )
}

const i18n = featureManifests['feature:vue-i18n']
check(
  'i18n 文件清单纯净',
  i18n.effects.creates.includes('src/i18n/locales/zh-CN/common.json') &&
    i18n.effects.creates.includes('src/i18n/LocaleProvider.vue') &&
    i18n.effects.creates.includes('src/i18n/i18n.d.ts') &&
    !i18n.effects.creates.includes('src/i18n/locales/zh-CN.json'),
)
const axios = featureManifests['feature:axios']
check('axios 文件包含 API.d.ts', axios.effects.creates.includes('src/utils/request/API.d.ts'))
const router = featureManifests['feature:vue-router']
check('router 文件包含 router.d.ts', router.effects.creates.includes('src/router/router.d.ts'))
const layout = featureManifests['ui-comp:ant-design-vue:layout']
check(
  'Layout 文件包含 Header/Logo/Sider',
  layout.effects.creates.includes('src/components/Layout/Header.vue') &&
    layout.effects.creates.includes('src/components/Layout/Logo.vue') &&
    layout.effects.creates.includes('src/components/Layout/Sider.vue'),
)
const vantLayout = featureManifests['ui-comp:vant:layout']
check(
  'Vant Layout 文件包含 Header/Footer',
  vantLayout.effects.creates.includes('src/components/Layout/Header.vue') &&
    vantLayout.effects.creates.includes('src/components/Layout/Footer.vue'),
)

const staleTokens = [
  'Vue Router 4',
  'pinia (^3.',
  'axios (^1.8.',
  'vue-i18n (^11.1.',
  'element-plus (^2.11.',
  'vant (^4.9.',
]
const serialized = JSON.stringify(featureManifests)
for (const token of staleTokens) {
  check(`无过期信息：${token}`, !serialized.includes(token))
}

console.log(`\nF16 验收：${passed} 通过 / ${failed} 失败`)
if (failed > 0) process.exitCode = 1
