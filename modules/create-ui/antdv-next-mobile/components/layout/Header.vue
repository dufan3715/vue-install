<script setup lang="ts">
import { computed } from 'vue'
// #i18n:if
import LocaleSwitcher from '@/components/LocaleSwitcher/index.vue'
// #i18n:end
// #theme:if
import ThemeSwitcher from '@/components/ThemeSwitcher/index.vue'
// #theme:end
import { useRoute, useRouter } from 'vue-router'

interface Props {
  /** 标题，缺省时取当前路由 meta.title */
  title?: string
  /** 是否显示返回入口 */
  showBack?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showBack: true,
})

const route = useRoute()
const router = useRouter()

const navTitle = computed(() => props.title ?? route.meta.title ?? '')

/**
 * 返回上一页；直接打开链接（无历史记录）时回首页兜底
 */
function handleBack() {
  if (window.history.state?.back) {
    router.back()
    return
  }
  router.replace('/')
}
</script>

<template>
  <!-- safe-area：适配刘海屏/状态栏；back 为 undefined 时只渲染返回箭头 -->
  <am-nav-bar
    :title="navTitle"
    :back="props.showBack ? undefined : false"
    safe-area
    bordered
    @back="handleBack"
  >
    <template #right>
      <!-- #i18n:if -->
      <slot name="locale-switcher">
        <LocaleSwitcher />
      </slot>
      <!-- #i18n:else -->
      <slot name="locale-switcher" />
      <!-- #i18n:end -->

      <!-- #theme:if -->
      <slot name="theme-switcher">
        <ThemeSwitcher />
      </slot>
      <!-- #theme:else -->
      <slot name="theme-switcher" />
      <!-- #theme:end -->
    </template>
  </am-nav-bar>
</template>
