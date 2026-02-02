<script setup lang="ts">
import useKeepAlive from '@/hooks/useKeepAlive'

const { include } = useKeepAlive()
</script>

<template>
  <router-view v-slot="{ Component }">
    <keep-alive :include="include">
      <component :is="Component" />
    </keep-alive>
  </router-view>
</template>
