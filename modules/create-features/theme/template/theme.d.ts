import type { Ref } from 'vue'

/**
 * 主题类型
 * - 'light': 浅色主题
 * - 'dark': 深色主题
 */
export type Theme = 'light' | 'dark'

/**
 * 主题配置选项
 */
export interface ThemeConfig {
  /**
   * 主题属性应用方式
   * - 'class': 在 html 元素上添加 class (如 class="dark")
   * - 'data-theme': 在 html 元素上添加 data-theme 属性 (如 data-theme="dark")
   * @default 'class'
   */
  attribute?: 'class' | 'data-theme'
  /**
   * 默认主题
   * @default 'light'
   */
  defaultTheme?: Theme
  /**
   * localStorage 存储键名
   * @default '__theme__'
   */
  storageKey?: string
}

/**
 * 主题选项
 */
export interface ThemeOption {
  value: Theme
  label: string
  icon: string
}

/**
 * Theme Store 类型
 */
export interface ThemeStore {
  /**
   * 当前主题
   */
  theme: Ref<Theme>
  /**
   * 设置主题
   */
  setTheme: (theme: Theme) => void
  /**
   * 主题选项列表
   */
  themeOptions: ThemeOption[]
}
