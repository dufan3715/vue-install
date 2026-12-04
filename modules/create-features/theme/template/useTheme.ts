/**
 * @file 主题切换 Composable (useTheme)
 * @description
 * 提供响应式主题偏好管理（支持 light / dark / system），
 * 自动同步持久化到 localStorage 并设置 DOM 根节点的 class 与 color-scheme，
 * 完全兼容 Tailwind CSS dark mode 及原生 CSS 变量系统。
 *
 * @remarks
 * - 配置：`defaultTheme`（light / dark / system，默认 light）、`storageKey`（默认 `__theme__`）
 * - CSS 变量：`--color-background` / `--color-foreground` / `--color-border` / `--color-primary` / `--shadow-*`（定义在 main.css）
 * - 集成：通过 `html.dark` 类名联动 Tailwind；index.html 内联脚本在首屏前同步主题，避免刷新闪烁（FOUC）
 *
 * @example
 * ```ts
 * import { useTheme } from '@/theme'
 * const { theme, preference, setTheme, themeOptions } = useTheme()
 * setTheme('dark')
 * setTheme('system') // 跟随系统
 * ```
 */

import { computed, inject, provide, ref } from 'vue'
import type { Theme, ThemeConfig, ThemePreference, ThemeStore } from './theme'

/**
 * Theme Store 注入 Key
 * @description 用于 provide/inject 复用同一主题实例
 */
export const ThemeStoreKey = Symbol('ThemeStore')

/**
 * 主题选项列表
 * @description 主题切换器渲染所用的固定选项
 */
export const themeOptions = [
  { value: 'light' as const, label: '浅色' },
  { value: 'dark' as const, label: '深色' },
  { value: 'system' as const, label: '跟随系统' },
]

/**
 * 默认配置
 */
const DEFAULT_CONFIG: Required<ThemeConfig> = {
  defaultTheme: 'light',
  storageKey: '__theme__',
}

/**
 * 读取系统偏好主题
 */
function getSystemTheme(): Theme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/**
 * 从 localStorage 获取存储的主题偏好
 */
function getStoredPreference(storageKey: string): ThemePreference | null {
  if (typeof window === 'undefined') return null
  const stored = localStorage.getItem(storageKey)
  if (stored && ['light', 'dark', 'system'].includes(stored)) {
    return stored as ThemePreference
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

  root.classList.remove('light', 'dark')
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
 * @description 初始化主题状态并同步 DOM、localStorage 与系统配色监听
 */
export function createThemeStore(userConfig?: ThemeConfig): ThemeStore {
  const config = { ...DEFAULT_CONFIG, ...userConfig }

  const preference = ref<ThemePreference>(
    getStoredPreference(config.storageKey) ?? config.defaultTheme,
  )

  // 系统底层主题响应式引用（供跟随系统模式联动）
  const systemTheme = ref<Theme>(getSystemTheme())

  // 解析后的实际主题（'system' 时跟随系统响应式主题）
  const theme = computed<Theme>(() =>
    preference.value === 'system' ? systemTheme.value : preference.value,
  )

  /**
   * 设置主题偏好
   */
  function setTheme(t: ThemePreference): void {
    preference.value = t
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(config.storageKey, t)
    }
    applyTheme(theme.value)
  }

  applyTheme(theme.value)

  // 跟随系统：监听系统主题变化并同步 DOM 与响应式状态
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onSystemChange = () => {
      systemTheme.value = getSystemTheme()
      if (preference.value === 'system') {
        applyTheme(theme.value)
      }
    }
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onSystemChange)
    } else if (typeof media.addListener === 'function') {
      // 兼容旧版 Safari
      media.addListener(onSystemChange)
    }
  }

  return {
    theme,
    preference,
    setTheme,
    themeOptions,
  }
}

/**
 * Theme Hook
 * @description 获取或创建主题 Store，供组件读取与切换主题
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
