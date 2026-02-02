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
      <header layout-header>
        <slot v-if="!layoutConfig.hideLayoutHeader" name="header">
          <Header />
        </slot>
      </header>

      <!-- 内容区域 -->
      <section layout-content>
        <slot />
      </section>

      <!-- 底部 footer -->
      <footer layout-footer>
        <slot v-if="!layoutConfig.hideLayoutFooter" name="footer">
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
    min-height: 0;
    overflow: hidden scroll;
  }

  section > :first-child {
    min-height: 100%;
  }
}

/* 当 layout-content 为空时，隐藏 header */
.layout:has([layout-content]:empty) [layout-header] {
  display: none;
}
</style>
