<script setup lang="ts">
import type { ItemType, MenuProps } from 'ant-design-vue'

import { AppstoreOutlined, HomeOutlined } from '@ant-design/icons-vue'
import { computed, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Logo from './Logo.vue'

defineProps<{ collapsed: boolean }>()

const route = useRoute()
const router = useRouter()

// 当前选中的菜单项 Key
const selectedKeys = computed(() => [route.path])

// 菜单图标映射表
const iconMap: Record<string, any> = {
  default: AppstoreOutlined,
  home: HomeOutlined,
}

// 根据名称获取图标组件渲染函数（未匹配时回退 default 图标）
function getIcon(iconName?: string) {
  const IconComponent = iconMap[iconName || 'default'] || iconMap.default
  return () => h(IconComponent)
}

// 根据路由配置生成过滤与排序后的菜单项列表
const menuItems = computed<ItemType[]>(() => {
  const routes = router.getRoutes()
  const items: Array<{ icon: any; key: string; label: string; order: number }> = []

  routes.forEach((routeRecord) => {
    const meta = routeRecord.meta || {}

    // 跳过需要隐藏的页面
    if (meta.hideInMenu) return
    if (meta.layout === false) return

    // 跳过没有页面标题的记录（404/403 等错误页与无 title 的工具页不出现在菜单）
    if (!meta.title) return

    // 跳过没有 path 或以 : 开头的动态路由
    if (!routeRecord.path || routeRecord.path.includes(':')) return

    // 跳过根路径重定向
    if (routeRecord.path === '/' && routeRecord.redirect) return

    // 跳过登录页
    if (routeRecord.path === '/login') return

    // 解析页面标题并收集菜单项
    const title = (meta.title as string) || routeRecord.name?.toString() || routeRecord.path
    items.push({
      icon: getIcon(meta.icon as string),
      key: routeRecord.path,
      label: title,
      order: meta.order ?? 999,
    })
  })

  // 按 order 升序排序
  items.sort((a, b) => a.order - b.order)

  return items
})

// 点击菜单项跳转对应路由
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
