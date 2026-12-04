<script setup lang="ts">
import type { TabBarItem } from '@antdv-next/mobile'
import { AppstoreOutlined, HomeOutlined } from '@antdv-next/icons'
import { computed, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

/**
 * meta.icon 名称 → 标签栏图标（未匹配时回退 default）
 */
const iconMap: Record<string, any> = {
  default: AppstoreOutlined,
  home: HomeOutlined,
}

/**
 * 根据名称获取图标组件（新增图标时在 iconMap 中补充映射）
 * @param {string} [iconName] - meta.icon 名称
 * @returns {object} 图标组件
 */
function getIcon(iconName?: string) {
  return iconMap[iconName || 'default'] || iconMap.default
}

/**
 * 一级页面标签项：仅收录有 title、未隐藏且非登录/错误页的路由
 */
const tabItems = computed<TabBarItem[]>(() => {
  const entries: Array<{ item: TabBarItem; order: number }> = []

  for (const routeRecord of router.getRoutes()) {
    const meta = routeRecord.meta || {}

    if (meta.hideInMenu) continue
    if (meta.layout === false) continue

    // 404/403 等错误页通常没有 title，避免进入标签栏
    if (!meta.title) continue

    if (!routeRecord.path || routeRecord.path.includes(':')) continue

    if (routeRecord.path === '/' && routeRecord.redirect) continue
    if (routeRecord.path === '/login') continue

    entries.push({
      item: {
        key: routeRecord.path,
        title: String(meta.title),
        icon: () => h(getIcon(meta.icon)),
      },
      order: meta.order ?? 999,
    })
  }

  return entries.sort((a, b) => a.order - b.order).map((entry) => entry.item)
})

/**
 * 当前激活项：精确匹配优先，否则取路径前缀命中的标签（兼容子路由）
 */
const activeKey = computed(() => {
  const current = tabItems.value.find(
    (item) => route.path === item.key || route.path.startsWith(`${String(item.key)}/`),
  )
  return current?.key ?? route.path
})

/**
 * 点击标签跳转对应路由
 * @param {string|number} key - 标签项 key（即路由 path）
 */
function handleChange(key: string | number) {
  router.push(String(key))
}
</script>

<template>
  <am-tab-bar
    v-if="tabItems.length > 0"
    :items="tabItems"
    :active-key="activeKey"
    safe-area
    bordered
    @change="handleChange"
  />
</template>
