import { inject, provide, ref, readonly } from 'vue'
import type { Theme, ResolvedTheme, ThemeConfig, ThemeStore } from './theme'

/**
 * Theme Store 注入 Key
 */
export const ThemeStoreKey = Symbol('ThemeStore')

/**
 * 主题选项列表
 */
export const themeOptions = [
  { value: 'light' as const, label: '浅色', icon: '☀️' },
  { value: 'dark' as const, label: '深色', icon: '🌙' },
  { value: 'system' as const, label: '跟随系统', icon: '💻' },
]

/**
 * 默认配置
 */
const DEFAULT_CONFIG: Required<ThemeConfig> = {
  attribute: 'class',
  defaultTheme: 'system',
  storageKey: '__theme__',
}

/**
 * 获取系统偏好主题
 */
function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/**
 * 解析主题
 */
function resolveTheme(theme: Theme): ResolvedTheme {
  return theme === 'system' ? getSystemTheme() : theme
}

/**
 * 从 localStorage 获取存储的主题
 */
function getStoredTheme(storageKey: string): Theme | null {
  if (typeof window === 'undefined') return null
  const stored = localStorage.getItem(storageKey)
  if (stored && ['light', 'dark', 'system'].includes(stored)) {
    return stored as Theme
  }
  return null
}

/**
 * 应用主题到 DOM
 */
function applyTheme(theme: ResolvedTheme, attribute: 'class' | 'data-theme'): void {
  const root = document.documentElement

  if (attribute === 'class') {
    root.classList.remove('light', 'dark')
    root.classList.add(theme)
  } else {
    root.setAttribute('data-theme', theme)
  }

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
  const resolvedTheme = ref<ResolvedTheme>(resolveTheme(initialTheme))

  /**
   * 设置主题
   */
  function setTheme(t: Theme): void {
    theme.value = t
    resolvedTheme.value = resolveTheme(t)
    localStorage.setItem(config.storageKey, t)
    applyTheme(resolvedTheme.value, config.attribute)
  }

  // 初始化 DOM
  applyTheme(resolvedTheme.value, config.attribute)

  return {
    theme,
    resolvedTheme: readonly(resolvedTheme),
    setTheme,
    themeOptions,
  }
}

/**
 * Theme Hook
 * @param config 配置参数（传入时创建并 provide store，不传时 inject 现有 store）
 */
export function useTheme(config?: ThemeConfig): ThemeStore {
  // 不传参数时，inject 现有 store
  if (!config) {
    const store = inject<ThemeStore | undefined>(ThemeStoreKey, undefined)
    if (store) return store
  }

  // 传入配置时，创建新 store
  const store = createThemeStore(config)

  // provide store
  provide(ThemeStoreKey, store)

  return store
}
