<script lang="ts" setup>
/**
 * 首页
 */
definePage({
  meta: {
    title: '首页',
    icon: 'home',
    order: 1,
  },
})
</script>

<template>
  <div class="home-page">
    <h1>首页</h1>
    <p>{{ $route.path }}</p>
  </div>
</template>

<style scoped lang="css">
.home-page {
  padding: 20px;
}
</style>
