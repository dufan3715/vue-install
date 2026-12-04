<script setup lang="ts">
import type { ItemType, MenuProps } from 'ant-design-vue'

import { AppstoreOutlined, HomeOutlined } from '@ant-design/icons-vue'
import { computed, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Logo from './Logo.vue'

/**
 * Sider 组件属性
 * @description collapsed 控制菜单折叠状态，由 Layout 透传
 */
interface Props {
  /** 侧边栏是否折叠 */
  collapsed: boolean
}
defineProps<Props>()

const route = useRoute()
const router = useRouter()

const selectedKeys = computed(() => [route.path])

const iconMap: Record<string, any> = {
  default: AppstoreOutlined,
  home: HomeOutlined,
}

/**
 * 获取菜单图标渲染函数
 * @description 未匹配到图标名时回退 default，避免菜单项缺图标
 */
function getIcon(iconName?: string) {
  const IconComponent = iconMap[iconName || 'default'] || iconMap.default
  return () => h(IconComponent)
}

const menuItems = computed<ItemType[]>(() => {
  const routes = router.getRoutes()
  const items: Array<{ icon: any; key: string; label: string; order: number }> = []

  routes.forEach((routeRecord) => {
    const meta = routeRecord.meta || {}

    if (meta.hideInMenu) return
    if (meta.layout === false) return

    // 404/403 等错误页通常没有 title，避免进入菜单
    if (!meta.title) return

    if (!routeRecord.path || routeRecord.path.includes(':')) return

    if (routeRecord.path === '/' && routeRecord.redirect) return

    if (routeRecord.path === '/login') return

    const title = (meta.title as string) || routeRecord.name?.toString() || routeRecord.path
    items.push({
      icon: getIcon(meta.icon as string),
      key: routeRecord.path,
      label: title,
      order: meta.order ?? 999,
    })
  })

  items.sort((a, b) => a.order - b.order)

  return items
})

const menuClick: MenuProps['onClick'] = ({ key }) => {
  router.push(key as string)
}
</script>

<template>
  <div class="sider-content">
    <Logo :collapsed="collapsed" style="height: 64px" />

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
