/**
 * 端到端验收脚本：monorepo 生成（模拟 create-monorepo 全流程，跳过交互）
 * 用法：node scripts/e2e-monorepo.mjs
 */
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const outRoot = path.join(repoRoot, '.e2e-out')
const templateDir = path.join(repoRoot, 'modules/create-monorepo/template')

const { monorepoLinterHandler } =
  await import('../modules/create-features/linter/monorepo-handler.js')
const { featureHandler: vueRouterHandler } =
  await import('../modules/create-features/vue-router/index.js')
const { featureHandler: axiosHandler } = await import('../modules/create-features/axios/index.js')
const { featureHandler: piniaHandler } = await import('../modules/create-features/pinia/index.js')
const { featureHandler: i18nHandler } = await import('../modules/create-features/vue-i18n/index.js')
const { featureHandler: themeHandler } = await import('../modules/create-features/theme/index.js')
const { featureHandler: jsxHandler } = await import('../modules/create-features/jsx/index.js')
const { featureHandler: tailwindHandler } =
  await import('../modules/create-features/tailwindcss/index.js')
const { featureHandler: lessHandler } = await import('../modules/create-features/less/index.js')
const { featureHandler: sassHandler } = await import('../modules/create-features/sass/index.js')
const { getComponentHandler, getUILibraryHandler } = await import('../modules/create-ui/index.js')
const { rewriteAntdvImportsForAntdvNext } = await import('../utils/antdvNextAdapter.js')
const { getPackageVersion } = await import('../utils/packageHelpers.js')

const APP_CONFIGS = [
  { name: 'pc', ui: 'antdv-next' },
  { name: 'h5', ui: 'vant' },
]

async function updateDepsWithinRange(deps) {
  for (const [name, versionRange] of Object.entries(deps)) {
    const prefix = versionRange.match(/^([\^~>=<\s]+)/)?.[1] || ''
    const latest = await getPackageVersion(name, versionRange)
    deps[name] = `${prefix}${latest}`
  }
}

async function initAppPackageJson(appDir, appName, projectName) {
  const packageJsonPath = path.join(appDir, 'package.json')
  const packageJson = fs.readJsonSync(packageJsonPath)
  packageJson.name = `@${projectName}/${appName}`
  // shared 包名随项目名（与 create-monorepo 一致）
  const sharedDep = packageJson.dependencies?.['@monorepo/shared']
  if (sharedDep) {
    delete packageJson.dependencies['@monorepo/shared']
    packageJson.dependencies[`@${projectName}/shared`] = sharedDep
  }
  // 与 create-monorepo 新版本策略一致：按模板 range 查最新
  await updateDepsWithinRange(packageJson.dependencies || {})
  await updateDepsWithinRange(packageJson.devDependencies || {})
  fs.writeJsonSync(packageJsonPath, packageJson, { spaces: 2 })
}

async function buildMonorepo(projectName, { features, styleTools, linter }) {
  const rootDir = path.join(outRoot, projectName)
  fs.removeSync(rootDir)
  fs.copySync(templateDir, rootDir)
  const gitignore = path.join(rootDir, 'gitignore')
  if (fs.existsSync(gitignore)) fs.renameSync(gitignore, path.join(rootDir, '.gitignore'))

  // shared 包名随项目名（与 create-monorepo 一致）
  const sharedPkgPath = path.join(rootDir, 'shared/package.json')
  if (fs.existsSync(sharedPkgPath)) {
    const sharedPkg = fs.readJsonSync(sharedPkgPath)
    sharedPkg.name = `@${projectName}/shared`
    fs.writeJsonSync(sharedPkgPath, sharedPkg, { spaces: 2 })
  }

  // 根 package.json
  const rootPkgPath = path.join(rootDir, 'package.json')
  const rootPkg = fs.readJsonSync(rootPkgPath)
  rootPkg.name = projectName
  rootPkg.version = '0.0.0'
  rootPkg.devDependencies = {
    '@commitlint/cli': `^${rootPkg.devDependencies?.['@commitlint/cli']?.replace('^', '') || '20.1.0'}`,
    '@commitlint/config-conventional': `^${rootPkg.devDependencies?.['@commitlint/config-conventional']?.replace('^', '') || '20.0.0'}`,
    husky: `^${rootPkg.devDependencies?.['husky']?.replace('^', '') || '9.1.7'}`,
  }
  delete rootPkg['lint-staged']
  rootPkg.scripts = {
    prepare: 'husky',
    clean:
      "node -e \"require('fs').rmSync('node_modules', { recursive: true, force: true })\" && pnpm -r exec node -e \"require('fs').rmSync('node_modules', { recursive: true, force: true })\"",
  }
  fs.writeJsonSync(rootPkgPath, rootPkg, { spaces: 2 })

  for (const app of APP_CONFIGS) {
    await initAppPackageJson(path.join(rootDir, 'apps', app.name), app.name, projectName)
  }

  // 与 create-monorepo/index.js 流程一致：linter → features → UI
  await monorepoLinterHandler(true, rootDir, {
    linter,
    appNames: APP_CONFIGS.map((a) => a.name),
    styleTools,
  })
  // 与 create-monorepo 一致：按 linter 方案清理冲突的模板残留配置
  if (linter === 'oxc') {
    for (const file of ['eslint.config.js', 'prettier.config.js', '.prettierignore']) {
      fs.removeSync(path.join(rootDir, file))
    }
  } else if (linter === 'eslint') {
    fs.removeSync(path.join(rootDir, 'eslint.config.js'))
  }

  for (const app of APP_CONFIGS) {
    const appDir = path.join(rootDir, 'apps', app.name)
    const useVueRouter = features.includes('vueRouter')

    // 与 applyAppFeatures 新顺序一致
    await axiosHandler(features.includes('axios'), appDir)
    await vueRouterHandler(useVueRouter, appDir, { useUnpluginRouter: true, linter })
    if (!useVueRouter) {
      fs.removeSync(path.join(appDir, 'src/views'))
      fs.writeFileSync(
        path.join(appDir, 'src/App.vue'),
        '<template>\n  <h1>Hello World</h1>\n</template>\n',
      )
    }
    await piniaHandler(features.includes('pinia'), appDir, { useVueRouter, linter })
    await i18nHandler(features.includes('i18n'), appDir, { linter })
    await themeHandler(features.includes('theme'), appDir, { linter })
    await jsxHandler(features.includes('jsx'), appDir, { linter })
    await tailwindHandler(styleTools.includes('tailwindcss'), appDir, { linter })
    await lessHandler(styleTools.includes('less'), appDir)
    await sassHandler(styleTools.includes('sass'), appDir)

    const uiHandler = await getUILibraryHandler(app.ui)
    if (uiHandler) await uiHandler(true, appDir)

    // 与 create-monorepo 新流程一致：UI 库后安装 Layout，antdv-next 复用 antdv 模板并改写包引用
    if (features.includes('vueRouter')) {
      const layoutLib = app.ui === 'antdv-next' ? 'ant-design-vue' : app.ui
      const layoutHandler = await getComponentHandler(layoutLib, 'layout')
      if (layoutHandler) {
        await layoutHandler(appDir)
        if (app.ui === 'antdv-next') {
          rewriteAntdvImportsForAntdvNext(path.join(appDir, 'src/components'))
        }
      }
    }
  }

  console.log(`✔ monorepo ${projectName} 生成完成`)
}

// 仅清理本脚本自身的产物目录
for (const dir of ['mono1-default', 'mono2-no-router', 'mono3-theme-i18n']) {
  fs.removeSync(path.join(outRoot, dir))
}

// 组合M1：默认全选（pc=antdv-next + h5=vant + tailwind + Layout）
await buildMonorepo('mono1-default', {
  linter: 'oxc',
  features: ['vueRouter', 'pinia', 'axios'],
  styleTools: ['tailwindcss'],
})

// 组合M2：取消 vue-router + theme/i18n（P0-4 场景 + UI 联动）
await buildMonorepo('mono2-no-router', {
  linter: 'oxc',
  features: ['pinia', 'axios', 'i18n', 'theme'],
  styleTools: ['tailwindcss'],
})

// 组合M3：默认栈 + theme + i18n（P1-1/P1-5 验证场景：
// antdv-next 的 ThemeSwitcher/LocaleSwitcher/Layout 全链路 + 包引用改写）
await buildMonorepo('mono3-theme-i18n', {
  linter: 'oxc',
  features: ['vueRouter', 'pinia', 'axios', 'i18n', 'theme'],
  styleTools: ['tailwindcss'],
})

console.log('全部生成完成：', outRoot)
