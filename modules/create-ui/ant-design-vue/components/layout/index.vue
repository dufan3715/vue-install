<script setup lang="ts">
import { theme } from 'ant-design-vue'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import Header from './Header.vue'
import Sider from './Sider.vue'

const route = useRoute()

/**
 * 侧边栏折叠状态
 */
const collapsed = ref(false)

const layoutConfig = computed(() => {
  const { hideLayout, hideLayoutBreadcrumb, hideLayoutHeader, hideLayoutSider } = route.meta
  return {
    hideLayout,
    hideLayoutBreadcrumb,
    hideLayoutHeader,
    hideLayoutSider,
  }
})

const currentTheme = ref('light')

const { darkAlgorithm, defaultAlgorithm, useToken } = theme
const { token } = useToken()
const colorBgContainer = computed(() => token.value.colorBgContainer)
</script>

<template>
  <template v-if="layoutConfig.hideLayout">
    <slot />
  </template>

  <template v-else>
    <a-config-provider :theme="{
      algorithm: currentTheme === 'dark' ? darkAlgorithm : defaultAlgorithm,
    }">
      <a-layout>
        <!-- 侧边栏 -->
        <a-layout-sider v-if="!layoutConfig.hideLayoutSider" v-model:collapsed="collapsed" :theme="currentTheme"
          :style="{ background: colorBgContainer }">
          <Sider :collapsed="collapsed" />
        </a-layout-sider>

        <a-layout>
          <!-- 顶部导航 -->
          <a-layout-header v-if="!layoutConfig.hideLayoutHeader" :style="{ background: colorBgContainer }">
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
:deep(.ant-layout-content) {
  padding: 16px;

  [page-content] {
    height: 100%;
    padding: 16px;
    background-color: v-bind('colorBgContainer');
  }
}

.ant-layout-sider {
  height: 100vh;
}
</style>
