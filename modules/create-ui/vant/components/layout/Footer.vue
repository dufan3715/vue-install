<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

/**
 * 路由 meta.icon → Vant 图标名
 */
const iconMap: Record<string, string> = {
  home: 'home-o',
  info: 'info-o',
  user: 'user-o',
  setting: 'setting-o',
}

type TabItem = {
  path: string
  title: string
  icon: string
  order: number
}

/**
 * 底部导航项：取有 title 的业务路由，按 meta.order 排序
 */
const tabItems = computed<TabItem[]>(() => {
  return router
    .getRoutes()
    .filter((item) => {
      const meta = item.meta ?? {}
      return (
        typeof meta.title === 'string' &&
        meta.title.length > 0 &&
        meta.layout !== false &&
        !item.path.includes(':') &&
        item.path !== '/'
      )
    })
    .map((item) => {
      const meta = item.meta ?? {}
      return {
        path: item.path,
        title: String(meta.title),
        icon: iconMap[String(meta.icon ?? '')] ?? 'apps-o',
        order: typeof meta.order === 'number' ? meta.order : 999,
      }
    })
    .sort((a, b) => a.order - b.order)
    .slice(0, 5)
})
</script>

<template>
  <van-tabbar :fixed="false" route safe-area-inset-bottom>
    <van-tabbar-item
      v-for="item in tabItems"
      :key="item.path"
      :icon="item.icon"
      :name="item.path"
      :to="item.path"
    >
      {{ item.title }}
    </van-tabbar-item>
  </van-tabbar>
</template>
