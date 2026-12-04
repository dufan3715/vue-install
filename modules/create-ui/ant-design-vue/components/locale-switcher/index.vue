<script setup lang="ts">
import LocaleProvider from '@/i18n/LocaleProvider.vue'
import { GlobalOutlined } from '@ant-design/icons-vue'
</script>

<template>
  <LocaleProvider v-slot="{ locale, localeOptions, setLocale }">
    <a-dropdown>
      <a-button type="text" class="locale-btn">
        <GlobalOutlined />
        <span class="locale-text">{{
          localeOptions.find((o) => o.value === locale)?.label || locale
        }}</span>
      </a-button>
      <template #overlay>
        <a-menu @click="({ key }: { key: string | number }) => setLocale(String(key))">
          <a-menu-item
            v-for="option in localeOptions"
            :key="option.value"
            :class="locale === option.value ? 'menu-item-active' : ''"
          >
            {{ option.label }}
          </a-menu-item>
        </a-menu>
      </template>
    </a-dropdown>
  </LocaleProvider>
</template>

<style scoped lang="css">
.locale-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 12px;
}

.locale-text {
  font-size: 14px;
}
</style>
