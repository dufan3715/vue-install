<script lang="ts" setup>
definePage({ meta: { title: '关于', order: 2 } })
</script>

<template>
  <div class="about-page">
    <h1>关于</h1>
    <p>{{ $route.path }}</p>
  </div>
</template>

<style scoped lang="css">
.about-page {
  padding: 20px;
}
</style>
