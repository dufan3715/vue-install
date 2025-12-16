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
