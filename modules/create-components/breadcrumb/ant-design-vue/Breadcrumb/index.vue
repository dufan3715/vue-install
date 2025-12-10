<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

/**
 * 面包屑数据（基于 route.matched）
 */
const breadcrumbItems = computed(() => {
  const items: Array<{ title: string; path: string; index: number }> = []

  route.matched.forEach((record, index) => {
    // 跳过没有 path 的记录
    if (!record.path || !record.name) return

    // 获取页面标题
    const title = (record.meta?.title as string) || record.name?.toString() || record.path

    items.push({
      title,
      path: record.path,
      index: index - route.matched.length, // 负数用于 router.go()
    })
  })

  return items
})

/**
 * 面包屑点击处理
 * 使用 router.go() 进行导航，保持历史记录的正确性
 */
function handleBreadcrumbClick(item: { index: number }) {
  // 如果是当前页面，不做任何操作
  if (item.index === 0) return

  // 使用 router.go() 进行页面跳转
  router.go(item.index)
}
</script>

<template>
  <a-breadcrumb>
    <a-breadcrumb-item v-for="(item, idx) in breadcrumbItems" :key="item.path">
      <template v-if="idx === breadcrumbItems.length - 1">
        {{ item.title }}
      </template>
      <template v-else>
        <a @click="handleBreadcrumbClick(item)">
          {{ item.title }}
        </a>
      </template>
    </a-breadcrumb-item>
  </a-breadcrumb>
</template>
