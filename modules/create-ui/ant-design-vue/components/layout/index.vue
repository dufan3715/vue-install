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
  const { hideLayout, hideLayoutBreadcrumb, hideLayoutFooter, hideLayoutHeader, hideLayoutSider } =
    route.meta
  return {
    hideLayout,
    hideLayoutBreadcrumb,
    hideLayoutFooter,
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
    <a-config-provider
      :theme="{
        algorithm: currentTheme === 'dark' ? darkAlgorithm : defaultAlgorithm,
      }"
    >
      <a-layout class="layout">
        <!-- 侧边栏 sider -->
        <a-layout-sider
          v-if="!layoutConfig.hideLayoutSider"
          v-model:collapsed="collapsed"
          :theme="currentTheme"
          :style="{ background: colorBgContainer }"
          class="layout-sider"
        >
          <slot name="sider" v-bind="{ collapsed }">
            <Sider :collapsed="collapsed" />
          </slot>
        </a-layout-sider>

        <a-layout>
          <!-- 顶部 header -->
          <a-layout-header
            v-if="!layoutConfig.hideLayoutHeader"
            :style="{ background: colorBgContainer }"
          >
            <slot name="header">
              <header class="layout-header" layout-header>
                <Header :hide-breadcrumb="!!layoutConfig.hideLayoutBreadcrumb" />
              </header>
            </slot>
          </a-layout-header>

          <!-- 内容区域 -->
          <a-layout-content class="layout-content">
            <slot />
          </a-layout-content>

          <!-- 底部 footer -->
          <a-layout-footer v-if="!layoutConfig.hideLayoutFooter" style="padding: 0">
            <slot name="footer">
              <footer class="layout-footer" layout-footer></footer>
            </slot>
          </a-layout-footer>
        </a-layout>
      </a-layout>
    </a-config-provider>
  </template>
</template>

<style scoped lang="css">
.layout {
  .layout-header {
    height: 100%;
  }

  .layout-content {
    padding: 16px;
  }

  .layout-content > :first-child {
    height: 100%;
    padding: 16px;
    background-color: v-bind('colorBgContainer');
  }

  .layout-sider {
    height: 100vh;
  }
}
</style>
