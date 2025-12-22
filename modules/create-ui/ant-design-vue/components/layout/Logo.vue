<script lang="ts" setup>
defineProps<{ collapsed: boolean }>()
</script>

<template>
  <a class="logo" href="/">
    <span v-if="collapsed">L</span>
    <span v-else>Logo</span>
  </a>
</template>

<style scoped lang="css">
.logo {
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
