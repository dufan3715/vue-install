<!--
  @component LocaleProvider 国际化语言提供者包装组件
  @description
  向子组件透传当前 locale、动态过滤的 localeOptions 以及 setLocale 方法，并自动同步全局 i18n 与 HTML lang 属性。
-->
<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { setGlobalLocale } from './index'

const i18n = useI18n()
const { availableLocales, locale } = i18n

/**
 * 语言选项候选列表（按字母排序展示）
 * 仅保留模板自带的语言包；新增语言时：
 * 1. 在 src/i18n/locales/<locale>/ 下添加语言包
 * 2. 在此列表补充对应条目（选项按 availableLocales 动态过滤，漏配语言包时不会出现）
 */
const allLocaleOptions = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en-US', label: 'English' },
]

/**
 * 动态根据当前项目中已有的语言包过滤可用选项
 */
const localeOptions = allLocaleOptions.filter((item) => availableLocales.includes(item.value))

/**
 * 设置语言（接收 string，兼容各种选择器组件）
 */
function setLocale(newLocale: string) {
  setGlobalLocale(newLocale)
}
</script>

<template>
  <slot :locale="locale" :locale-options="localeOptions" :set-locale="setLocale" />
</template>
