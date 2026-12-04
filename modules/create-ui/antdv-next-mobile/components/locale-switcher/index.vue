<script setup lang="ts">
import type { ActionSheetAction } from '@antdv-next/mobile'
import LocaleProvider from '@/i18n/LocaleProvider.vue'
import { GlobalOutlined } from '@antdv-next/icons'
import { ref } from 'vue'

const open = ref(false)

/**
 * 语言选项 → 动作面板选项
 * @param {Array<{ value: string, label: string }>} options - 可用语言列表
 * @returns {ActionSheetAction[]} 动作面板选项
 */
function toActions(options: Array<{ value: string; label: string }>): ActionSheetAction[] {
  return options.map((option) => ({ key: option.value, text: option.label }))
}
</script>

<template>
  <LocaleProvider v-slot="{ locale, localeOptions, setLocale }">
    <am-button
      type="text"
      size="small"
      class="locale-btn"
      style="--am-button-padding-inline: 6px"
      :aria-label="`切换语言（当前 ${locale}）`"
      @click="open = true"
    >
      <GlobalOutlined class="locale-icon" />
    </am-button>

    <am-action-sheet
      v-model:open="open"
      :actions="toActions(localeOptions)"
      :cancel-text="null"
      @action="(action: ActionSheetAction) => setLocale(String(action.key))"
    />
  </LocaleProvider>
</template>

<style scoped lang="css">
.locale-btn {
  display: flex;
  justify-content: center;
  align-items: center;
}

.locale-icon {
  font-size: 18px;
}
</style>
