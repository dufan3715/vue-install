<script setup lang="ts">
import type { ItemType, MenuProps } from 'ant-design-vue'

import { AppstoreOutlined, HomeOutlined } from '@ant-design/icons-vue'
import { computed, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Logo from './Logo.vue'

defineProps<{ collapsed: boolean }>()

const route = useRoute()
const router = useRouter()

/**
 * 当前选中的菜单项
 */
const selectedKeys = computed(() => [route.path])

/**
 * 图标映射
 */
const iconMap: Record<string, any> = {
  default: AppstoreOutlined,
  home: HomeOutlined,
}

/**
 * 获取图标组件
 */
function getIcon(iconName?: string) {
  const IconComponent = iconMap[iconName || 'default'] || iconMap.default
  return () => h(IconComponent)
}

/**
 * 基于路由生成菜单项
 */
const menuItems = computed<ItemType[]>(() => {
  const routes = router.getRoutes()
  const items: Array<{ icon: any; key: string; label: string; order: number }> = []

  routes.forEach((routeRecord) => {
    const meta = routeRecord.meta || {}

    // 跳过需要隐藏的页面
    if (meta.hideInMenu) return
    if (meta.hideLayout) return

    // 跳过没有 path 或以 : 开头的动态路由
    if (!routeRecord.path || routeRecord.path.includes(':')) return

    // 跳过根路径重定向
    if (routeRecord.path === '/' && routeRecord.redirect) return

    // 跳过 404 等特殊页面
    if (routeRecord.path === '/404' || routeRecord.path === '/login') return

    // 获取页面标题
    const title = (meta.title as string) || routeRecord.name?.toString() || routeRecord.path

    items.push({
      icon: getIcon(meta.icon as string),
      key: routeRecord.path,
      label: title,
      order: (meta.order as number) ?? 999,
    })
  })

  // 按 order 排序
  items.sort((a, b) => a.order - b.order)

  return items
})

/**
 * 菜单点击处理
 */
const menuClick: MenuProps['onClick'] = ({ key }) => {
  router.push(key as string)
}
</script>

<template>
  <div class="sider-content">
    <!-- logo -->
    <Logo :collapsed="collapsed" style="height: 64px" />

    <!-- 菜单 -->
    <a-menu
      v-model:selected-keys="selectedKeys"
      class="menu"
      mode="inline"
      :items="menuItems"
      @click="menuClick"
    />
  </div>
</template>

<style scoped lang="css">
.sider-content {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.ant-menu.menu {
  flex: 1;
  border: none;
}
</style>
