<!--
  @component ThemeProvider 主题提供者包装组件
  @description
  向子组件通过作用域插槽（Scoped Slot）透传 theme、themeOptions 及 setTheme 方法，
  方便在模板视图层直接消费主题上下文。
-->
<script setup lang="ts">
import { useTheme } from './useTheme'

const { theme, setTheme, themeOptions } = useTheme()
</script>

<template>
  <slot :theme="theme" :theme-options="themeOptions" :set-theme="setTheme" />
</template>
