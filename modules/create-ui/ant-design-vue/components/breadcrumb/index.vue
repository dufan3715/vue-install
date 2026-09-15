<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

/**
 * 面包屑数据（基于 route.matched）
 */
const breadcrumbItems = computed(() => {
  const items: Array<{ title: string; path: string }> = []

  route.matched.forEach((record) => {
    // 跳过没有 path 的记录
    if (!record.path || !record.name) return

    // 获取页面标题
    const title = (record.meta?.title as string) || record.name?.toString() || record.path

    items.push({
      title,
      path: record.path,
    })
  })

  return items
})

/**
 * 面包屑点击处理
 * 直接 router.push 到对应路径：
 * router.go() 是浏览器历史栈回退，从其他入口直达时历史深度不足会跳不动，
 * 且 matched 被过滤后索引与历史步数并不对应
 */
function handleBreadcrumbClick(item: { path: string }) {
  // 如果是当前页面，不做任何操作
  if (item.path === route.path) return

  router.push(item.path)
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
