<script lang="ts" setup>
defineProps<{ collapsed: boolean }>()
</script>

<template>
  <h1 class="logo">
    <a href="/">
      <span v-if="collapsed">L</span>
      <span v-else>Logo</span>
    </a>
  </h1>
</template>

<style scoped lang="css">
.logo {
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
