import fs from 'fs-extra'
import path from 'path'
const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const out = path.join(repoRoot, '.e2e-out/case6-ep-tailwind')
fs.removeSync(out)
fs.copySync(path.join(repoRoot, 'modules/create-app/template'), out)
const gi = path.join(out, 'gitignore')
if (fs.existsSync(gi)) fs.renameSync(gi, path.join(out, '.gitignore'))

const { featureHandler: linter } = await import('../modules/create-features/linter/index.js')
const { featureHandler: router } = await import('../modules/create-features/vue-router/index.js')
const { featureHandler: axios } = await import('../modules/create-features/axios/index.js')
const { featureHandler: pinia } = await import('../modules/create-features/pinia/index.js')
const { featureHandler: tailwind } = await import('../modules/create-features/tailwindcss/index.js')
const { featureHandler: ep } = await import('../modules/create-ui/element-plus/index.js')
const { createFeatureContext, renderFeatureMarkers } = await import('../utils/templateMarkers.js')

await linter(true, out, { linter: 'oxc' })
await router(true, out, { linter: 'oxc' })
await axios(true, out)
await pinia(true, out, { useVueRouter: true, linter: 'oxc' })
await tailwind(true, out, { linter: 'oxc' })
await ep(true, out)
const featureContext = createFeatureContext({
  features: ['vueRouter', 'axios', 'pinia'],
  styleTools: ['tailwindcss'],
  ui: 'element-plus',
  linter: 'oxc',
})
renderFeatureMarkers(path.join(out, 'src/main.ts'), featureContext)
renderFeatureMarkers(path.join(out, 'src/App.vue'), featureContext)
renderFeatureMarkers(path.join(out, 'vite.config.ts'), featureContext)
renderFeatureMarkers(path.join(out, 'index.html'), featureContext)
renderFeatureMarkers(path.join(out, 'src/assets/styles/main.css'), featureContext)
console.log('done')
