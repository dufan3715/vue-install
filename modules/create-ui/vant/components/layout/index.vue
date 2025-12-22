<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import Footer from './Footer.vue'
import Header from './Header.vue'

const route = useRoute()

const layoutConfig = computed(() => {
  const { hideLayout, hideLayoutFooter, hideLayoutHeader } = route.meta
  return {
    hideLayout,
    hideLayoutFooter,
    hideLayoutHeader,
  }
})
</script>

<template>
  <template v-if="layoutConfig.hideLayout">
    <slot />
  </template>

  <template v-else>
    <div class="layout">
      <!-- 顶部 header -->
      <div v-if="!layoutConfig.hideLayoutHeader" layout-header class="layout-header">
        <slot name="header">
          <Header />
        </slot>
      </div>

      <!-- 内容区域 -->
      <div layout-content class="layout-content">
        <slot />
      </div>

      <!-- 底部 footer -->
      <div v-if="!layoutConfig.hideLayoutFooter" layout-footer class="layout-footer">
        <slot name="footer">
          <Footer />
        </slot>
      </div>
    </div>
  </template>
</template>

<style scoped lang="css">
.layout {
  display: flex;
  flex-direction: column;
  height: 100dvh;

  .layout-content {
    flex: 1;
  }

  .layout-content>:first-child {
    min-height: 100%;
  }
}
</style>
