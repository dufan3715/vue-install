import { createI18n } from 'vue-i18n'

/**
 * 语言包类型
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
 * 加载locales目录下所有语言包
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
 * @returns 语言
 */
export const getInitLocale = (): string => {
  const availableLocales = Object.keys(localeMessages)

  const storedLocale = localStorage.getItem(LANGUAGE_STORAGE_KEY)
  if (storedLocale && availableLocales.includes(storedLocale)) {
    return storedLocale
  }

  const browserLocale = navigator.language
  if (browserLocale && availableLocales.includes(browserLocale)) {
    return browserLocale
  }

  return 'en-US'
}

const i18n = createI18n({
  legacy: false,
  locale: getInitLocale(),
  fallbackLocale: 'en-US',
  messages: localeMessages,
})

/**
 * 获取全局语言
 * @returns 语言
 */
export const getGlobalLocale = (): string => {
  return i18n.global.locale.value
}

/**
 * 设置全局语言
 * @param locale 语言
 */
export const setGlobalLocale = (locale: string) => {
  i18n.global.locale.value = locale
  localStorage.setItem(LANGUAGE_STORAGE_KEY, locale)
  document.documentElement.lang = locale
}

export { default as LocaleProvider } from './LocaleProvider.vue'

export default i18n
