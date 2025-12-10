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
  attribute: 'class',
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
 */
function applyTheme(theme: Theme, attribute: 'class' | 'data-theme'): void {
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

  /**
   * 设置主题
   */
  function setTheme(t: Theme): void {
    theme.value = t
    localStorage.setItem(config.storageKey, t)
    applyTheme(t, config.attribute)
  }

  // 初始化 DOM
  applyTheme(initialTheme, config.attribute)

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
