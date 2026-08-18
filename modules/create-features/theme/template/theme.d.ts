/**
 * @file 主题模块类型声明
 * @description 定义主题名称、配置项及 ThemeStore 的 TypeScript 接口。
 */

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
}

/**
 * Theme Store 类型
 */
export interface ThemeStore {
  /**
   * 当前主题响应式引用
   */
  theme: Ref<Theme>
  /**
   * 设置主题方法
   */
  setTheme: (theme: Theme) => void
  /**
   * 主题选项列表
   */
  themeOptions: ThemeOption[]
}
