/**
 * @file 主题切换模块入口
 * @description
 * 导出 useTheme Hook、ThemeProvider 组件、类型声明以及 Vue 插件安装方法。
 *
 * @example
 * ```ts
 * import themePlugin from '@/theme'
 * app.use(themePlugin, { defaultTheme: 'dark' })
 * ```
 */

import type { App } from 'vue'

import type { ThemeConfig } from './theme.d'

import { createThemeStore, ThemeStoreKey } from './useTheme'

export * from './theme.d'
export { default as ThemeProvider } from './ThemeProvider.vue'
export * from './useTheme'

/**
 * Theme Vue 插件
 */
export default {
  install(app: App, options?: ThemeConfig) {
    const store = createThemeStore(options)
    app.provide(ThemeStoreKey, store)
  },
}
