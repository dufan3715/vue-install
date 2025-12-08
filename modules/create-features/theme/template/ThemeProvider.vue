<script setup lang="ts">
import { useTheme } from './useTheme'

const { theme, resolvedTheme, setTheme, themeOptions } = useTheme()
</script>

<template>
  <slot
    :theme="theme"
    :resolved-theme="resolvedTheme"
    :theme-options="themeOptions"
    :set-theme="setTheme"
  />
</template>
