<script setup lang="ts">
import { useTheme } from './useTheme'

const { theme, setTheme, themeOptions } = useTheme()
</script>

<template>
  <slot :theme="theme" :theme-options="themeOptions" :set-theme="setTheme" />
</template>
