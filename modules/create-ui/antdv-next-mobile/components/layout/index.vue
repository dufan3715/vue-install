<script setup lang="ts">
// #theme:if
import { computed } from 'vue'
import { useTheme } from '@/theme'
// #theme:else
import { computed, ref } from 'vue'
// #theme:end
import { useRoute } from 'vue-router'

import Footer from './Footer.vue'
import Header from './Header.vue'

defineOptions({ name: 'MobileLayout' })

const route = useRoute()

const layoutConfig = computed(() => {
  const { layout } = route.meta
  // 对象形态下省略的区块默认显示；false 字面量表示整体隐藏
  const layoutObj = typeof layout === 'object' ? layout : undefined
  return {
    hideAll: layout === false,
    header: layoutObj?.header !== false,
    footer: layoutObj?.footer !== false,
  }
})

/**
 * 当前主题
 */
// #theme:if
const currentTheme = useTheme().theme
// #theme:else
const currentTheme = ref<'light' | 'dark'>('light')
// #theme:end

/**
 * 交给 ConfigProvider 的主题算法：字符串形态无需从组件库根入口导入，
 * 避免把全部组件的样式打进首屏
 */
const algorithm = computed(() => (currentTheme.value === 'dark' ? 'dark' : 'default'))
</script>

<template>
  <!-- provider 提升到最外层：layout: false 分支（如登录页）保持统一主题算法配置 -->
  <am-config-provider :theme="{ algorithm }">
    <div class="app-layout">
      <template v-if="layoutConfig.hideAll">
        <slot />
      </template>

      <template v-else>
        <header v-if="layoutConfig.header" class="app-layout__header">
          <slot name="header">
            <Header />
          </slot>
        </header>

        <main class="app-layout__content">
          <slot />
        </main>

        <footer v-if="layoutConfig.footer" class="app-layout__footer">
          <slot name="footer">
            <Footer />
          </slot>
        </footer>
      </template>
    </div>
  </am-config-provider>
</template>

<style scoped lang="css">
.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  color: var(--am-color-text);
  background: var(--am-color-bg-layout);
}

.app-layout__header,
.app-layout__footer {
  flex: none;
}

.app-layout__content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
</style>
