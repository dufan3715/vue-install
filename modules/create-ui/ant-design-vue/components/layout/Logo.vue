<script lang="ts" setup>
import { useRouter } from 'vue-router'

defineProps<{ collapsed: boolean }>()

const router = useRouter()
</script>

<template>
  <h1 class="logo">
    <a @click.prevent="router.push('/')">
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

a {
  cursor: pointer;
}
</style>
