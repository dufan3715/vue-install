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
  const { layout } = route.meta
  // 对象形态下省略的区块默认显示；false 字面量表示整体隐藏
  const layoutObj = typeof layout === 'object' ? layout : undefined
  return {
    hideAll: layout === false,
    header: layoutObj?.header !== false,
    sider: layoutObj?.sider !== false,
    breadcrumb: layoutObj?.breadcrumb !== false,
    footer: layoutObj?.footer !== false,
  }
})

const currentTheme = ref<'light' | 'dark'>('light')

const { darkAlgorithm, defaultAlgorithm } = theme
</script>

<template>
  <!-- provider 提升到最外层：layout: false 分支（如登录页）保持统一主题算法配置 -->
  <a-config-provider
    :theme="{
      algorithm: currentTheme === 'dark' ? darkAlgorithm : defaultAlgorithm,
    }"
  >
    <template v-if="layoutConfig.hideAll">
      <slot />
    </template>

    <template v-else>
      <a-layout class="layout">
        <!-- 侧边栏 sider：背景色由 antd 的 colorBgHeader/colorBgLayout token 随 algorithm 自动切换 -->
        <a-layout-sider
          v-if="layoutConfig.sider"
          v-model:collapsed="collapsed"
          :theme="currentTheme"
          class="layout-sider"
        >
          <slot name="sider" v-bind="{ collapsed }">
            <Sider :collapsed="collapsed" />
          </slot>
        </a-layout-sider>

        <a-layout>
          <!-- 顶部 header -->
          <a-layout-header v-if="layoutConfig.header">
            <slot name="header">
              <header class="layout-header" layout-header>
                <Header :hide-breadcrumb="!layoutConfig.breadcrumb" />
              </header>
            </slot>
          </a-layout-header>

          <!-- 内容区域 -->
          <a-layout-content class="layout-content">
            <slot />
          </a-layout-content>

          <!-- 底部 footer -->
          <a-layout-footer v-if="layoutConfig.footer" style="padding: 0">
            <slot name="footer">
              <footer class="layout-footer" layout-footer></footer>
            </slot>
          </a-layout-footer>
        </a-layout>
      </a-layout>
    </template>
  </a-config-provider>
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
  }

  .layout-sider {
    height: 100vh;
  }
}
</style>
