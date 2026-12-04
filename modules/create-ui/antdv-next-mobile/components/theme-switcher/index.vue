<script setup lang="ts">
import ThemeProvider from '@/theme/ThemeProvider.vue'
</script>

<template>
  <ThemeProvider v-slot="{ theme, setTheme }">
    <am-button
      type="text"
      size="small"
      class="theme-btn"
      style="--am-button-padding-inline: 6px"
      :aria-label="theme === 'light' ? '切换到深色主题' : '切换到浅色主题'"
      @click="setTheme(theme === 'light' ? 'dark' : 'light')"
    >
      <svg v-if="theme === 'light'" class="theme-icon sun" viewBox="0 0 24 24" aria-hidden="true">
        <g stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none">
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </g>
        <circle cx="12" cy="12" r="6" fill="currentColor" />
      </svg>

      <svg v-else class="theme-icon moon" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12.3 22c-5.5-.4-9.5-5.4-9-10.9.4-4.8 4.2-8.6 9-9 .4 0 .8.2 1 .5.2.3.2.8-.1 1.1-2 2.7-1.4 6.4 1.3 8.4 2.1 1.6 5 1.6 7.1 0 .3-.2.7-.3 1.1-.1.3.2.5.6.5 1-.2 2.7-1.5 5.1-3.6 6.8-1.5 1.2-3.3 2-5.3 2z"
        />
      </svg>
    </am-button>
  </ThemeProvider>
</template>

<style scoped lang="css">
.theme-btn {
  display: flex;
  justify-content: center;
  align-items: center;
}

.theme-icon {
  width: 18px;
  height: 18px;
}
</style>
