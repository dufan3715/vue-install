<script lang="ts" setup>
/**
 * 403 无权限页面
 */
definePage({ meta: { title: '403', layout: false } })
</script>

<template>
  <div>{{ $route.path }}</div>
</template>

<style scoped lang="css"></style>
