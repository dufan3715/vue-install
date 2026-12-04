<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

/**
 * 顶部标题：优先使用路由 meta.title
 */
const title = computed(() => {
  const metaTitle = route.meta.title
  return typeof metaTitle === 'string' && metaTitle ? metaTitle : 'Vant App'
})

/**
 * 非首页显示返回箭头
 */
const showBack = computed(() => route.path !== '/home')

const handleBack = () => {
  router.back()
}
</script>

<template>
  <van-nav-bar :title="title" :left-arrow="showBack" safe-area-inset-top @click-left="handleBack" />
</template>

<style scoped lang="css">
:deep(.van-nav-bar__title) {
  font-weight: 600;
}
</style>
