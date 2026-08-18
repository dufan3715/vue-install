/**
 * @file 国际化 (i18n) 模块配置文件
 * @description
 * 初始化 vue-i18n 实例，自动扫描 `@/i18n/locales/` 下的多语言文件（支持 json、json5、js、ts 格式），
 * 并提供浏览器语言探测、localStorage 持久化与 document.documentElement.lang 同步。
 *
 * @example
 * ```ts
 * import { useI18n } from 'vue-i18n'
 * const { t, locale } = useI18n()
 * console.log(t('common.confirm'))
 * ```
 */

import { createI18n } from 'vue-i18n'

/**
 * 语言包类型（基于 zh-CN 语言包提供完整键名推导）
 */
export type LocaleMessageType = {
  common: typeof import('@/i18n/locales/zh-CN/common.json')
}

type MessagesType = Record<string, LocaleMessageType>

/**
 * 支持的语言包文件扩展名
 */
const SUPPORTED_EXTENSIONS = ['json', 'json5', 'js', 'ts'] as const

/**
 * 加载 locales 目录下所有语言包
 * 支持 .json, .json5, .js, .ts 格式
 * @returns 语言包对象
 */
function loadLocaleMessages() {
  const messages: Record<string, Record<string, any>> = {}
  const modules = import.meta.glob('./locales/**/*.{json,json5,js,ts}', {
    eager: true,
    import: 'default',
  })
  const extPattern = SUPPORTED_EXTENSIONS.join('|')
  const regex = new RegExp(`locales/(.+?)/(.+)\\.(${extPattern})$`)
  for (const path in modules) {
    const matched = path.match(regex)
    if (matched) {
      const locale = matched[1]
      const key = matched[2]
      if (!locale || !key) continue
      messages[locale] = messages[locale] || {}
      messages[locale][key] = modules[path]
    }
  }
  return messages
}

const localeMessages = loadLocaleMessages() as MessagesType

/**
 * localStorage 键名
 */
const LANGUAGE_STORAGE_KEY = '__language__'

/**
 * 获取初始语言
 * @returns 语言标识
 */
export const getInitLocale = (): string => {
  const availableLocales = Object.keys(localeMessages)

  if (typeof localStorage !== 'undefined') {
    const storedLocale = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (storedLocale && availableLocales.includes(storedLocale)) {
      return storedLocale
    }
  }

  if (typeof navigator !== 'undefined' && navigator.language) {
    const browserLocale = navigator.language
    if (availableLocales.includes(browserLocale)) {
      return browserLocale
    }
    // 匹配如 zh 对应 zh-CN
    const baseLang = browserLocale.split('-')[0]
    const matched = availableLocales.find((l) => l.startsWith(baseLang))
    if (matched) return matched
  }

  return availableLocales.includes('zh-CN') ? 'zh-CN' : availableLocales[0] || 'en-US'
}

const initialLocale = getInitLocale()

if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLocale
}

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: 'zh-CN',
  messages: localeMessages,
})

/**
 * 获取全局语言
 * @returns 当前全局语言
 */
export const getGlobalLocale = (): string => {
  return i18n.global.locale.value
}

/**
 * 设置全局语言
 * @param locale - 语言标识
 */
export const setGlobalLocale = (locale: string) => {
  i18n.global.locale.value = locale
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, locale)
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }
}

export { default as LocaleProvider } from './LocaleProvider.vue'

export default i18n
