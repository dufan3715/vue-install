<script setup lang="ts">
import { theme } from 'ant-design-vue'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import Header from './Header.vue'
import Sider from './Sider.vue'

const route = useRoute()

const currentTheme = ref('light')
const algorithm = computed(() => {
  return currentTheme.value === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm
})

/**
 * 侧边栏折叠状态
 */
const collapsed = ref(false)

const layoutConfig = computed(() => {
  const { hideLayout, hideLayoutSider, hideLayoutHeader, hideLayoutBreadcrumb } = route.meta
  return {
    hideLayout,
    hideLayoutSider,
    hideLayoutHeader,
    hideLayoutBreadcrumb,
  }
})
</script>

<template>
  <template v-if="layoutConfig.hideLayout">
    <slot />
  </template>

  <template v-else>
    <a-config-provider :theme="{
      algorithm,
    }">
      <a-layout>
        <!-- 侧边栏 -->
        <a-layout-sider v-if="!layoutConfig.hideLayoutSider" v-model:collapsed="collapsed" collapsible>
          <Sider :collapsed="collapsed" />
        </a-layout-sider>

        <a-layout>
          <!-- 顶部导航 -->
          <a-layout-header v-if="!layoutConfig.hideLayoutHeader">
            <Header :hide-breadcrumb="!!layoutConfig.hideLayoutBreadcrumb" />
          </a-layout-header>

          <!-- 内容区域 -->
          <a-layout-content>
            <slot />
          </a-layout-content>
        </a-layout>
      </a-layout>
    </a-config-provider>
  </template>
</template>

<style scoped>
.ant-layout,
.ant-layout-content {
  background-color: transparent;
}

.ant-layout-content {
  padding: 16px;
}

.ant-layout-sider,
.ant-layout-header {
  background-color: var(--color-background);
}

.ant-layout-sider {
  height: 100vh;
}

:deep(.ant-layout-sider-trigger) {
  color: var(--color-foreground);
  background-color: var(--color-background);
}

:deep([page-content]) {
  height: 100%;
  padding: 16px;
  background: var(--color-background);
}
</style>
