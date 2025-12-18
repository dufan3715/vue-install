<script lang="ts" setup>
/**
 * 403 无权限页面
 */
definePage({ meta: { title: '403', hideLayout: true } })
</script>

<template>
  <div class="error-page">
    <h1>403</h1>
    <p>无权限访问</p>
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

