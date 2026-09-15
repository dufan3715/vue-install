/**
 * @file 主题模块类型声明
 * @description 定义主题名称、配置项及 ThemeStore 的 TypeScript 接口。
 */

import type { Ref } from 'vue'

/**
 * 主题类型（解析后的实际主题）
 * - 'light': 浅色主题
 * - 'dark': 深色主题
 */
export type Theme = 'light' | 'dark'

/**
 * 主题偏好（用户可选项）
 * - 'system': 跟随系统偏好（prefers-color-scheme）
 */
export type ThemePreference = Theme | 'system'

/**
 * 主题配置选项
 */
export interface ThemeConfig {
  /**
   * 默认主题偏好
   * @default 'light'
   */
  defaultTheme?: ThemePreference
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
  value: ThemePreference
  label: string
}

/**
 * Theme Store 类型
 */
export interface ThemeStore {
  /**
   * 当前主题响应式引用（解析后的实际主题，'system' 时为系统主题）
   */
  theme: Ref<Theme>
  /**
   * 当前主题偏好（可能是 'system'）
   */
  preference: Ref<ThemePreference>
  /**
   * 设置主题偏好方法
   */
  setTheme: (theme: ThemePreference) => void
  /**
   * 主题选项列表
   */
  themeOptions: ThemeOption[]
}
