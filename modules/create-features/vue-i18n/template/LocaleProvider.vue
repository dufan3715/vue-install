<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { setGlobalLocale } from './index'

const i18n = useI18n()
const { locale, availableLocales } = i18n

/**
 * 语言选项列表
 */
const localeOptions = [
  { value: 'en-US', label: 'English' },
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'es', label: 'Español' },
  { value: 'ar', label: 'العربية' },
  { value: 'pt', label: 'Português' },
  { value: 'ru', label: 'Русский' },
  { value: 'ja', label: '日本語' },
].filter((item) => availableLocales.includes(item.value))

/**
 * 设置语言
 */
function setLocale(newLocale: string) {
  setGlobalLocale(newLocale)
}
</script>

<template>
  <slot :locale="locale" :locale-options="localeOptions" :set-locale="setLocale" />
</template>
