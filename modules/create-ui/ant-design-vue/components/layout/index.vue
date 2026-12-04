<script setup lang="ts">
import { theme } from 'ant-design-vue'
import { computed, ref } from 'vue'
// #theme:if
import { useTheme } from '@/theme'
// #theme:end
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

/**
 * 当前主题
 */
// #theme:if
const currentTheme = useTheme().theme
// #theme:else
const currentTheme = ref<'light' | 'dark'>('light')
// #theme:end

const { useToken } = theme
const { token } = useToken()

/**
 * Header 背景使用主题 token：antd Layout 的 colorBgHeader 默认为固定深色 #001529，
 * 不会跟随 algorithm 切换，需要显式绑定 colorBgContainer / colorText。
 */
const headerStyle = computed(() => ({
  background: token.value.colorBgContainer,
  color: token.value.colorText,
}))
</script>

<template>
  <template v-if="layoutConfig.hideAll">
    <slot />
  </template>

  <template v-else>
    <a-layout class="layout">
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
        <a-layout-header v-if="layoutConfig.header" :style="headerStyle">
          <slot name="header">
            <header class="layout-header" layout-header>
              <Header :hide-breadcrumb="!layoutConfig.breadcrumb" />
            </header>
          </slot>
        </a-layout-header>

        <a-layout-content class="layout-content">
          <slot />
        </a-layout-content>

        <a-layout-footer v-if="layoutConfig.footer" style="padding: 0">
          <slot name="footer">
            <footer class="layout-footer" layout-footer></footer>
          </slot>
        </a-layout-footer>
      </a-layout>
    </a-layout>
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

  /* :where() 权重为 0，页面根节点 class 可正常覆盖默认间距 */
  :where(.layout-content > :first-child) {
    height: 100%;
    padding: 16px;
  }

  .layout-sider {
    height: 100vh;
  }
}
</style>
