/**
 * @file 主题切换 Composable (useTheme)
 * @description
 * 提供响应式主题切换管理（支持 light / dark 主题），
 * 自动同步持久化到 localStorage 并设置 DOM 根节点的 class 与 color-scheme，
 * 完全兼容 Tailwind CSS dark mode 及原生 CSS 变量系统。
 *
 * @example
 * ```ts
 * import { useTheme } from '@/theme'
 * const { theme, setTheme, themeOptions } = useTheme()
 * setTheme('dark')
 * ```
 */

import { inject, provide, ref } from 'vue'
import type { Theme, ThemeConfig, ThemeStore } from './theme'

/**
 * Theme Store 注入 Key
 */
export const ThemeStoreKey = Symbol('ThemeStore')

/**
 * 主题选项列表
 */
export const themeOptions = [
  { value: 'light' as const, label: '浅色' },
  { value: 'dark' as const, label: '深色' },
]

/**
 * 默认配置
 */
const DEFAULT_CONFIG: Required<ThemeConfig> = {
  defaultTheme: 'light',
  storageKey: '__theme__',
}

/**
 * 从 localStorage 获取存储的主题
 */
function getStoredTheme(storageKey: string): Theme | null {
  if (typeof window === 'undefined') return null
  const stored = localStorage.getItem(storageKey)
  if (stored && ['light', 'dark'].includes(stored)) {
    return stored as Theme
  }
  return null
}

/**
 * 应用主题到 DOM
 * 使用 class 模式，与 Tailwind CSS dark mode 兼容
 */
function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement

  // 移除所有主题类名
  root.classList.remove('light', 'dark')
  // 添加当前主题类名（Tailwind 使用 'dark' class）
  if (theme === 'dark') {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }

  // 设置 color-scheme 以支持系统级主题
  root.style.colorScheme = theme
}

/**
 * 创建 Theme Store
 */
export function createThemeStore(userConfig?: ThemeConfig): ThemeStore {
  const config = { ...DEFAULT_CONFIG, ...userConfig }

  // 获取初始主题
  const storedTheme = getStoredTheme(config.storageKey)
  const initialTheme = storedTheme ?? config.defaultTheme

  // 创建响应式状态
  const theme = ref<Theme>(initialTheme)

  /**
   * 设置主题
   */
  function setTheme(t: Theme): void {
    theme.value = t
    localStorage.setItem(config.storageKey, t)
    applyTheme(t)
  }

  // 初始化 DOM
  applyTheme(initialTheme)

  return {
    theme,
    setTheme,
    themeOptions,
  }
}

/**
 * Theme Hook
 * @param config 配置参数（传入时创建并 provide store，不传时 inject 现有 store）
 */
export function useTheme(config?: ThemeConfig): ThemeStore {
  if (!config) {
    const store = inject<ThemeStore | undefined>(ThemeStoreKey, undefined)
    if (store) return store
  }

  const store = createThemeStore(config)
  provide(ThemeStoreKey, store)
  return store
}
