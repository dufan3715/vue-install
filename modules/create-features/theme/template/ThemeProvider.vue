<script setup lang="ts">
/**
 * @component ThemeProvider
 * @description
 * 无渲染组件，通过默认作用域插槽透传主题上下文，便于在模板层直接消费。
 *
 * @slot default - 作用域插槽参数：{ theme, themeOptions, setTheme }
 */

import { useTheme } from './useTheme'

const { theme, setTheme, themeOptions } = useTheme()
</script>

<template>
  <slot :theme="theme" :theme-options="themeOptions" :set-theme="setTheme" />
</template>
