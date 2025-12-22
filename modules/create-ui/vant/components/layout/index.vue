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
      <header v-if="!layoutConfig.hideLayoutHeader" layout-header>
        <slot name="header">
          <Header />
        </slot>
      </header>

      <!-- 内容区域 -->
      <section layout-content>
        <slot />
      </section>

      <!-- 底部 footer -->
      <footer v-if="!layoutConfig.hideLayoutFooter" layout-footer>
        <slot name="footer">
          <Footer />
        </slot>
      </footer>
    </div>
  </template>
</template>

<style scoped lang="css">
.layout {
  display: flex;
  flex-direction: column;
  height: 100dvh;

  section {
    flex: 1;
  }

  section>:first-child {
    min-height: 100%;
  }
}
</style>
