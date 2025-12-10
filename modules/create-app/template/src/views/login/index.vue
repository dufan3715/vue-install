<script lang="ts" setup>
/**
 * 登录页不需要 Layout
 */
definePage({
  meta: {
    hideLayout: true,
  },
})
</script>

<template>
  <div class="login-page">
    <h1>登录</h1>
    <p>{{ $route.path }}</p>
  </div>
</template>

<style scoped lang="css">
.login-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
}
</style>
