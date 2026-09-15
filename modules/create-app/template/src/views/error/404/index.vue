<script lang="ts" setup>
/**
 * 404 页面不存在
 */
definePage({ meta: { title: '404', layout: false } })
</script>

<template>
  <div>{{ $route.path }}</div>
</template>

<style scoped lang="css"></style>
