<script lang="ts" setup>
/**
 * 404 页面不存在
 */
definePage({ meta: { title: '404', hideLayout: true } })
</script>

<template>
  <div class="error-page">
    <h1>404</h1>
    <p>页面不存在</p>
    <p>{{ $route.path }}</p>
  </div>
</template>

<style scoped lang="css">
.error-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
}
</style>

