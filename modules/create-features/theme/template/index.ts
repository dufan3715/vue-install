import type { App } from 'vue'
import type { ThemeConfig } from './theme'
import { createThemeStore, ThemeStoreKey } from './useTheme'

export * from './theme'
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
